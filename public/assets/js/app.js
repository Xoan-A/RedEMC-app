(function ($) {
    'use strict';
    var FIELDS = ['name', 'email', 'phone'];
    var PAGE_SIZE = 8;
    var REFRESH_INTERVAL_MS = 30000;
    var MAX_REFRESH_DELAY_MS = 300000;
    var listView = window.PersonListView;
    var rules = null;
    var preparingForm = false;
    var loading = false;
    var saving = false;
    var requestNumber = 0;
    var activeRequest = null;
    var page = 1;
    var pages = 0;
    var total = 0;
    var people = [];
    var pinned = null;
    var reviewedFields = {};
    var validationFeedback = false;
    var refreshTimer = null;
    var refreshDelay = REFRESH_INTERVAL_MS;
    var refreshBlockedUntil = 0;
    var pageActive = isPageActive();
    var token = $('meta[name="csrf-token"]').attr('content');

    function status(message, kind) {
        $('#form-status').text(message).removeClass('is-error is-warning')
            .addClass(kind ? 'is-' + kind : '');
    }

    function controls() {
        $('#save-button').prop('disabled', saving || rules === null);
        $('#save-spinner').prop('hidden', !saving);
        $('#save-label').text(saving ? 'Guardando…' : 'Agregar persona');
        $('#person-form').attr('aria-busy', String(saving));
        $('#person-form input').prop('disabled', saving);
        $('#previous-page').prop('disabled', loading || page <= 1);
        $('#next-page').prop('disabled', loading || page >= pages);
    }

    function renderList() {
        listView.render({
            people: people, page: page, pages: pages, total: total,
            pageSize: PAGE_SIZE, highlightedId: pinned ? pinned.id : null, loading: loading
        });
        controls();
    }

    function prependPerson(person, items) {
        return [person].concat(items.filter(function (item) { return item.id !== person.id; })).slice(0, PAGE_SIZE);
    }

    function isPageActive() {
        return !document.hidden && document.hasFocus();
    }

    function retrySeconds(xhr) {
        var value = Number(xhr.getResponseHeader('Retry-After'));
        return Number.isFinite(value) && value > 0 ? Math.ceil(value) : 60;
    }

    function cancelRefresh() {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
    }

    function scheduleRefresh() {
        cancelRefresh();
        if (!isPageActive()) return;
        var delay = Math.max(refreshDelay, refreshBlockedUntil - Date.now());
        refreshTimer = window.setTimeout(refreshList, delay);
    }

    function refreshList() {
        if (!isPageActive()) return;
        if (loading || saving || Date.now() < refreshBlockedUntil) {
            scheduleRefresh();
            return;
        }
        listPage(page, false, true);
    }

    function activityChanged() {
        var active = isPageActive();
        if (active === pageActive) return;
        pageActive = active;
        cancelRefresh();
        if (active) refreshList();
    }

    function beginListRequest(keepPinned, background) {
        if (!keepPinned) pinned = null;
        loading = true;
        $('#people-list').attr('aria-busy', 'true');
        $('#empty-state, #retry-area').prop('hidden', true);
        if (!background) $('#list-message').removeClass('is-error').text('Cargando personas…');
        controls();
    }

    function applyListResponse(response, keepPinned) {
        refreshDelay = REFRESH_INTERVAL_MS;
        refreshBlockedUntil = 0;
        people = response.data;
        page = response.pagination.page;
        pages = response.pagination.total_pages;
        total = response.pagination.total;
        if (keepPinned && pinned) people = prependPerson(pinned, people);
        $('#list-message').removeClass('is-error').text('');
    }

    function listFailed(xhr) {
        refreshDelay = Math.min(refreshDelay * 2, MAX_REFRESH_DELAY_MS);
        if (xhr.status === 429) {
            refreshBlockedUntil = Date.now() + retrySeconds(xhr) * 1000;
        }
        $('#list-message').addClass('is-error').text(xhr.status === 429
            ? 'Se alcanzó el límite de consultas. El listado se actualizará cuando se pueda volver a consultar.'
            : 'No se pudo cargar el listado. Intentá nuevamente.');
        $('#retry-area').prop('hidden', false);
        // Keep the last confirmed data; a failed request is never an empty list.
    }

    function finishListRequest(background) {
        loading = false;
        activeRequest = null;
        $('#people-list').attr('aria-busy', 'false');
        var position = background ? { x: window.scrollX, y: window.scrollY } : null;
        renderList();
        if (position) window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
        if ($('#retry-area').prop('hidden') === false) $('#empty-state').prop('hidden', true);
        scheduleRefresh();
    }

    function listPage(target, keepPinned, background) {
        cancelRefresh();
        requestNumber += 1;
        var current = requestNumber;
        if (activeRequest) activeRequest.abort();
        beginListRequest(keepPinned, background);
        activeRequest = $.ajax({
            url: '/api/people.php', data: { page: target }, dataType: 'json', timeout: 15000
        }).done(function (response) {
            if (current !== requestNumber) return;
            applyListResponse(response, keepPinned);
        }).fail(function (xhr, reason) {
            if (current !== requestNumber || reason === 'abort') return;
            listFailed(xhr);
        }).always(function () {
            if (current !== requestNumber) return;
            finishListRequest(background);
        });
    }

    function clearErrors() {
        reviewedFields = {};
        validationFeedback = false;
        FIELDS.forEach(function (field) {
            fieldError(field, null);
        });
    }

    function fieldError(field, message) {
        var input = $('#' + field).toggleClass('is-invalid', Boolean(message));
        if (message) input.attr('aria-invalid', 'true');
        else input.removeAttr('aria-invalid');
        input.attr('aria-describedby', field + (message ? '-error' : '-help'));
        $('#' + field + '-help').prop('hidden', Boolean(message));
        $('#' + field + '-error').text(message || '').prop('hidden', !message);
    }

    function validationStatus() {
        var messages = FIELDS.map(function (field) { return $('#' + field + '-error').text(); })
            .filter(function (message) { return message !== ''; });
        status(messages.length ? 'Revisá los campos indicados para agregar la persona. ' + messages.join(' ') : '',
            messages.length ? 'error' : null);
    }

    function validateForm() {
        return window.PersonValidation.validate({
            name: $('#name').val(), email: $('#email').val(), phone: $('#phone').val()
        }, rules);
    }

    function feedbackValue(field, value) {
        return field === 'email' ? value.toLowerCase() : value;
    }

    function fieldErrors(fields, rejectedData) {
        var first = null;
        validationFeedback = true;
        FIELDS.forEach(function (field) {
            if (!fields[field]) return;
            reviewedFields[field] = {
                serverMessage: rejectedData ? fields[field] : null,
                rejectedValue: rejectedData ? feedbackValue(field, rejectedData[field]) : null
            };
            fieldError(field, fields[field]);
            if (first === null) first = field;
        });
        return first;
    }

    function reviewField(field) {
        var previous = reviewedFields[field];
        if (!previous || rules === null || saving) return;
        var result = validateForm();
        var message = result.fields[field];
        // Format validation cannot confirm uniqueness. Keep the server's rejection
        // for the same normalized value, including email changes of casing only.
        if (!message && previous.rejectedValue === feedbackValue(field, result.data[field])) {
            message = previous.serverMessage;
        }
        fieldError(field, message);
        if (validationFeedback) {
            validationStatus();
        }
    }

    function renewToken() {
        return $.ajax({ url: '/api/csrf.php', dataType: 'json', timeout: 10000 })
            .done(function (response) { token = response.token; });
    }

    function loadRules() {
        if (preparingForm) return;
        preparingForm = true;
        var retryButton = $('#form-retry-button').attr('aria-busy', 'true');
        $.ajax({ url: '/assets/validation-rules.json', dataType: 'json', timeout: 10000 })
            .done(function (response) {
                rules = response;
                status('');
                controls();
                if (retryButton.is(':focus')) document.getElementById('name').focus();
                retryButton.prop('hidden', true);
            }).fail(function () {
                status('No se pudo preparar el formulario. Usá “Reintentar formulario” para volver a cargarlo.', 'error');
                retryButton.prop('hidden', false);
            }).always(function () {
                preparingForm = false;
                retryButton.attr('aria-busy', 'false');
            });
    }

    function recoverSession() {
        status('Estamos actualizando la sesión. Tus datos se conservaron.', 'warning');
        renewToken().done(function () {
            status('Sesión actualizada. Podés volver a agregar la persona; tus datos se conservaron.', 'warning');
        }).fail(function () {
            status('No pudimos actualizar la sesión. Tus datos se conservaron. Intentá nuevamente.', 'error');
        });
    }

    function saveSucceeded(person) {
        var previousPage = page;
        pinned = person;
        page = 1;
        total += 1;
        pages = Math.ceil(total / PAGE_SIZE);
        people = prependPerson(person, previousPage === 1 ? people : []);
        renderList();
        $('#person-form')[0].reset();
        status('Persona agregada. Ya podés encontrarla al principio del listado.');
        listPage(1, true);
        return { personId: person.id };
    }

    function saveFailed(xhr, reason, rejectedData) {
        var error = xhr.responseJSON && xhr.responseJSON.error;
        if (xhr.status === 409 || xhr.status === 422) {
            var field = fieldErrors(error ? error.fields : {}, rejectedData);
            if (field) validationStatus();
            else status(error ? error.message : 'No pudimos validar los datos. Tus datos se conservaron.', 'error');
            return { field: field };
        }
        if (xhr.status === 403 && error && error.code === 'csrf_failed') {
            recoverSession();
        } else if (xhr.status === 403) {
            status(error ? error.message : 'No pudimos autorizar la solicitud. Tus datos se conservaron.', 'error');
        } else if (xhr.status === 413) {
            status(error ? error.message : 'La solicitud supera el tamaño permitido.', 'error');
        } else if (xhr.status === 429) {
            status('Se alcanzó el límite de envíos. Esperá ' + retrySeconds(xhr)
                + ' segundos antes de intentar nuevamente. Tus datos se conservaron.', 'error');
        } else if (reason === 'timeout' || xhr.status === 0 || xhr.status >= 500 || !error) {
            status('No pudimos confirmar el guardado. Tus datos se conservaron. Revisá el listado antes de volver a enviar.', 'warning');
            listPage(1, false);
        } else {
            status(error.message || 'No pudimos completar la solicitud. Tus datos se conservaron.', 'error');
        }
        return null;
    }

    function finishSave(focusTarget) {
        saving = false;
        controls();
        // Inputs must be enabled before focusing a rejected field.
        if (focusTarget && focusTarget.personId) {
            listView.focusPerson(focusTarget.personId, false);
        } else if (focusTarget && focusTarget.field) {
            document.getElementById(focusTarget.field).focus();
        }
        scheduleRefresh();
    }

    function savePerson(data) {
        var focusTarget = null;
        saving = true;
        controls();
        $.ajax({
            url: '/api/people.php',
            method: 'POST',
            contentType: 'application/json; charset=utf-8',
            dataType: 'json',
            headers: { 'X-CSRF-Token': token },
            data: JSON.stringify(data),
            timeout: 15000
        }).done(function (response) {
            focusTarget = saveSucceeded(response.data);
        }).fail(function (xhr, reason) {
            focusTarget = saveFailed(xhr, reason, data);
        }).always(function () {
            finishSave(focusTarget);
        });
    }

    function submitPerson(event) {
        event.preventDefault();
        if (saving || rules === null) return;
        clearErrors();
        status('');
        var result = validateForm();
        if (Object.keys(result.fields).length > 0) {
            var invalidField = fieldErrors(result.fields);
            if (invalidField) document.getElementById(invalidField).focus();
            validationStatus();
            return;
        }
        savePerson(result.data);
    }

    $('#person-form').on('submit', submitPerson);
    $('#person-form input').on('input', function () {
        // Correct existing feedback while typing; avoid showing fresh errors
        // on every keystroke once a field has been corrected.
        if ($(this).hasClass('is-invalid')) reviewField(this.name);
    }).on('blur', function () {
        reviewField(this.name);
    });
    $('#previous-page').on('click', function () { if (!loading && page > 1) listPage(page - 1, false); });
    $('#next-page').on('click', function () { if (!loading && page < pages) listPage(page + 1, false); });
    $('#retry-button').on('click', function () {
        if (Date.now() >= refreshBlockedUntil) listPage(page, true);
    });
    $('#form-retry-button').on('click', loadRules);
    document.addEventListener('visibilitychange', activityChanged);
    window.addEventListener('focus', activityChanged);
    window.addEventListener('blur', activityChanged);
    window.addEventListener('pagehide', cancelRefresh);
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) {
            pageActive = false;
            activityChanged();
        }
    });
    loadRules();
    listPage(1, false);
}(window.jQuery));

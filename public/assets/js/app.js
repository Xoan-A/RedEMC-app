(function ($) {
    'use strict';
    var rules = null;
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
    var refreshDelay = 30000;
    var refreshBlockedUntil = 0;
    var pageActive = isPageActive();
    var token = $('meta[name="csrf-token"]').attr('content');
    var dateFormatter = new Intl.DateTimeFormat('es-UY', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Montevideo'
    });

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

    function render() {
        var focusedId = $(document.activeElement).closest('#people-list .person-card').attr('data-id');
        var list = $('#people-list').empty();
        people.slice(0, 8).forEach(function (person) {
            var initials = person.name.split(/ +/).filter(Boolean).slice(0, 2)
                .map(function (part) { return Array.from(part)[0]; }).join('').toLocaleUpperCase('es');
            var card = $('<div>').addClass('person-card').attr('role', 'listitem').attr('data-id', person.id);
            var nameId = 'person-name-' + person.id;
            if (pinned && person.id === pinned.id) card.addClass('is-new');
            if ((pinned && person.id === pinned.id) || person.id === focusedId) {
                card.attr('tabindex', '-1').attr('aria-labelledby', nameId);
            }
            $('<span>').addClass('person-avatar').attr('aria-hidden', 'true').text(initials).appendTo(card);
            var details = $('<div>').addClass('person-details').appendTo(card);
            $('<div>').addClass('person-name').attr('id', nameId).text(person.name).appendTo(details);
            $('<p>').addClass('person-email').text(person.email).appendTo(details);
            $('<p>').addClass('person-phone').text(person.phone || 'Sin teléfono').appendTo(details);
            $('<time>').addClass('person-date').attr('datetime', person.created_at)
                .attr('title', 'Fecha de registro, hora de Uruguay').text(dateFormatter.format(new Date(person.created_at))).appendTo(card);
            list.append(card);
        });
        $('#empty-state').prop('hidden', people.length !== 0 || loading);
        $('#total-count').text(total).attr('aria-label', total + (total === 1 ? ' persona registrada' : ' personas registradas'));
        $('#pagination').prop('hidden', total === 0);
        $('#page-current').text(page + ' / ' + Math.max(1, pages));
        var first = total === 0 ? 0 : (page - 1) * 8 + 1;
        var last = total === 0 ? 0 : first + people.length - 1;
        $('#page-summary').text(first + '–' + last + ' de ' + total);
        controls();
        // Replacing a focused card must not lose focus or scroll again.
        // If the user moved elsewhere while the GET was pending, leave focus there.
        if (focusedId && !focusPerson(focusedId, true)) {
            $('#list-title').attr('tabindex', '-1')[0].focus({ preventScroll: true });
        }
    }

    function focusPerson(id, preventScroll) {
        var card = $('#people-list .person-card').filter(function () {
            return $(this).attr('data-id') === id;
        })[0];
        if (card) card.focus({ preventScroll: preventScroll });
        return Boolean(card);
    }

    function isPageActive() {
        return !document.hidden && document.hasFocus();
    }

    function retrySeconds(xhr) {
        var value = Number(xhr.getResponseHeader('Retry-After'));
        return Number.isFinite(value) && value > 0 ? Math.ceil(value) : 60;
    }

    function scheduleRefresh() {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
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
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
        if (active) refreshList();
    }

    function listPage(target, keepPinned, background) {
        window.clearTimeout(refreshTimer);
        refreshTimer = null;
        requestNumber += 1;
        var current = requestNumber;
        if (activeRequest) activeRequest.abort();
        if (!keepPinned) pinned = null;
        loading = true;
        $('#people-list').attr('aria-busy', 'true');
        $('#empty-state, #retry-area').prop('hidden', true);
        if (!background) $('#list-message').removeClass('is-error').text('Cargando personas…');
        controls();
        activeRequest = $.ajax({
            url: '/api/people.php', data: { page: target }, dataType: 'json', timeout: 15000
        }).done(function (response) {
            if (current !== requestNumber) return;
            refreshDelay = 30000;
            refreshBlockedUntil = 0;
            people = response.data;
            page = response.pagination.page;
            pages = response.pagination.total_pages;
            total = response.pagination.total;
            if (keepPinned && pinned) {
                people = [pinned].concat(people.filter(function (person) { return person.id !== pinned.id; })).slice(0, 8);
            }
            $('#list-message').removeClass('is-error').text('');
        }).fail(function (xhr, reason) {
            if (current !== requestNumber || reason === 'abort') return;
            refreshDelay = Math.min(refreshDelay * 2, 300000);
            if (xhr.status === 429) {
                refreshBlockedUntil = Date.now() + retrySeconds(xhr) * 1000;
            }
            $('#list-message').addClass('is-error').text(xhr.status === 429
                ? 'Se alcanzó el límite de consultas. El listado se actualizará cuando se pueda volver a consultar.'
                : 'No se pudo cargar el listado. Intentá nuevamente.');
            $('#retry-area').prop('hidden', false);
            // Keep the last confirmed data; a failed request is never an empty list.
        }).always(function () {
            if (current !== requestNumber) return;
            loading = false;
            activeRequest = null;
            $('#people-list').attr('aria-busy', 'false');
            var position = background ? { x: window.scrollX, y: window.scrollY } : null;
            render();
            if (position) window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
            if ($('#retry-area').prop('hidden') === false) $('#empty-state').prop('hidden', true);
            scheduleRefresh();
        });
    }

    function clearErrors() {
        reviewedFields = {};
        validationFeedback = false;
        ['name', 'email', 'phone'].forEach(function (field) {
            fieldError(field, null);
        });
    }

    function fieldError(field, message) {
        var input = $('#' + field).toggleClass('is-invalid', Boolean(message));
        if (message) input.attr('aria-invalid', 'true');
        else input.removeAttr('aria-invalid');
        $('#' + field + '-error').text(message || '');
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
        ['name', 'email', 'phone'].forEach(function (field) {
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
            var hasErrors = $('#person-form .is-invalid').length > 0;
            status(hasErrors ? 'Revisá los campos indicados para agregar la persona.' : '', hasErrors ? 'error' : null);
        }
    }

    function renewToken() {
        return $.ajax({ url: '/api/csrf.php', dataType: 'json', timeout: 10000 })
            .done(function (response) { token = response.token; });
    }

    function loadRules() {
        $.ajax({ url: '/assets/validation-rules.json', dataType: 'json', timeout: 10000 })
            .done(function (response) {
                rules = response;
                status('');
                controls();
            }).fail(function () {
                status('No se pudo preparar el formulario. Usá el botón de reintentar para volver a cargarlo.', 'error');
                $('#retry-area').prop('hidden', false);
            });
    }

    $('#person-form').on('submit', function (event) {
        event.preventDefault();
        if (saving || rules === null) return;
        clearErrors();
        status('');
        var result = validateForm();
        if (Object.keys(result.fields).length > 0) {
            var invalidField = fieldErrors(result.fields);
            if (invalidField) document.getElementById(invalidField).focus();
            status('Revisá los campos indicados para agregar la persona.', 'error');
            return;
        }
        var focusAfterSave = null;
        saving = true;
        controls();
        $.ajax({
            url: '/api/people.php',
            method: 'POST',
            contentType: 'application/json; charset=utf-8',
            dataType: 'json',
            headers: { 'X-CSRF-Token': token },
            data: JSON.stringify(result.data),
            timeout: 15000
        }).done(function (response) {
            var previousPage = page;
            pinned = response.data;
            page = 1;
            total += 1;
            pages = Math.ceil(total / 8);
            people = [pinned].concat(previousPage === 1 ? people.filter(function (person) { return person.id !== pinned.id; }) : []).slice(0, 8);
            render();
            $('#person-form')[0].reset();
            status('Persona agregada. Ya podés encontrarla al principio del listado.');
            focusAfterSave = { personId: pinned.id };
            listPage(1, true);
        }).fail(function (xhr, reason) {
            var error = xhr.responseJSON && xhr.responseJSON.error;
            if (xhr.status === 409 || xhr.status === 422) {
                focusAfterSave = { field: fieldErrors(error ? error.fields : {}, result.data) };
                status(error ? error.message : 'Revisá los campos indicados.', 'error');
            } else if (xhr.status === 403) {
                status('Estamos actualizando la sesión. Tus datos se conservaron.', 'warning');
                renewToken().done(function () {
                    status('Sesión actualizada. Podés volver a agregar la persona; tus datos se conservaron.', 'warning');
                }).fail(function () {
                    status('No pudimos actualizar la sesión. Tus datos se conservaron. Intentá nuevamente.', 'error');
                });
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
        }).always(function () {
            saving = false;
            controls();
            if (focusAfterSave && focusAfterSave.personId) {
                focusPerson(focusAfterSave.personId, false);
            } else if (focusAfterSave && focusAfterSave.field) {
                document.getElementById(focusAfterSave.field).focus();
            }
            scheduleRefresh();
        });
    });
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
        if (rules === null) loadRules();
        if (Date.now() >= refreshBlockedUntil) listPage(page, true);
    });
    document.addEventListener('visibilitychange', activityChanged);
    window.addEventListener('focus', activityChanged);
    window.addEventListener('blur', activityChanged);
    window.addEventListener('pagehide', function () { window.clearTimeout(refreshTimer); });
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) {
            pageActive = false;
            activityChanged();
        }
    });
    loadRules();
    listPage(1, false);
}(window.jQuery));

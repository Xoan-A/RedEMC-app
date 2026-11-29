(function (root, $) {
    'use strict';
    var dateFormatter = new Intl.DateTimeFormat('es-UY', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Montevideo'
    });

    function initials(name) {
        return name.split(/ +/).filter(Boolean).slice(0, 2)
            .map(function (part) { return Array.from(part)[0]; }).join('').toLocaleUpperCase('es');
    }

    function personCard(person, highlightedId, focusedId) {
        var card = $('<div>').addClass('person-card').attr('role', 'listitem').attr('data-id', person.id);
        var nameId = 'person-name-' + person.id;
        if (person.id === highlightedId) card.addClass('is-new');
        if (person.id === highlightedId || person.id === focusedId) {
            card.attr('tabindex', '-1').attr('aria-labelledby', nameId);
        }
        $('<span>').addClass('person-avatar').attr('aria-hidden', 'true').text(initials(person.name)).appendTo(card);
        var details = $('<div>').addClass('person-details').appendTo(card);
        $('<div>').addClass('person-name').attr('id', nameId).text(person.name).appendTo(details);
        $('<p>').addClass('person-email').text(person.email).appendTo(details);
        $('<p>').addClass('person-phone').text(person.phone || 'Sin teléfono').appendTo(details);
        $('<time>').addClass('person-date').attr('datetime', person.created_at)
            .attr('title', 'Fecha de registro, hora de Uruguay')
            .text(dateFormatter.format(new Date(person.created_at))).appendTo(card);
        return card;
    }

    function renderPagination(state) {
        $('#total-count').text(state.total)
            .attr('aria-label', state.total + (state.total === 1 ? ' persona registrada' : ' personas registradas'));
        $('#pagination').prop('hidden', state.total === 0);
        $('#page-current').text(state.page + ' / ' + Math.max(1, state.pages));
        var first = state.total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
        var last = state.total === 0 ? 0 : first + state.people.length - 1;
        $('#page-summary').text(first + '–' + last + ' de ' + state.total);
    }

    function focusPerson(id, preventScroll) {
        var card = $('#people-list .person-card').filter(function () {
            return $(this).attr('data-id') === id;
        })[0];
        if (card) card.focus({ preventScroll: preventScroll });
        return Boolean(card);
    }

    function render(state) {
        var focusedId = $(document.activeElement).closest('#people-list .person-card').attr('data-id');
        var list = $('#people-list').empty();
        state.people.slice(0, state.pageSize).forEach(function (person) {
            list.append(personCard(person, state.highlightedId, focusedId));
        });
        $('#empty-state').prop('hidden', state.people.length !== 0 || state.loading);
        renderPagination(state);
        // Restore only a card that was still focused when its DOM was replaced.
        if (focusedId && !focusPerson(focusedId, true)) {
            $('#list-title').attr('tabindex', '-1')[0].focus({ preventScroll: true });
        }
    }

    root.PersonListView = { render: render, focusPerson: focusPerson };
}(window, window.jQuery));

(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.PersonValidation = factory();
    }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    function matches(pattern, value) {
        var match = new RegExp('^(?:' + pattern + ')$', 'u').exec(value);
        return match !== null && match[0].length === value.length;
    }
    function nameError(name, rules) {
        if (name === '') {
            return rules.required;
        }
        if (Array.from(name).length > rules.maxLength) return rules.tooLong;
        return matches(rules.pattern, name) ? null : rules.invalid;
    }

    function emailError(email, rules) {
        if (email === '') {
            return rules.required;
        }
        if (/[ \t\r\n\f\v]/.test(email)) return rules.whitespace;
        if (/[^\x00-\x7F]/.test(email)) return rules.unsupported;
        if (email.length > rules.maxLength) return rules.tooLong;
        if (email.split('@')[0].length > rules.localMaxLength) return rules.localTooLong;
        return matches(rules.pattern, email) ? null : rules.invalid;
    }

    function validate(input, rules) {
        var name = (input.name || '').replace(/^ +| +$/g, '').normalize('NFC');
        var email = input.email || '';
        var phone = input.phone || '';
        var errors = {
            name: nameError(name, rules.name),
            email: emailError(email, rules.email),
            phone: phone !== '' && !matches(rules.phone.pattern, phone) ? rules.phone.invalid : null
        };
        var fields = {};
        Object.keys(errors).forEach(function (field) {
            if (errors[field] !== null) fields[field] = errors[field];
        });
        return { fields: fields, data: { name: name, email: email, phone: phone } };
    }
    return { validate: validate };
}));

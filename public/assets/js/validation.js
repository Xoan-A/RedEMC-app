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
    function validate(input, rules) {
        var name = (input.name || '').replace(/^ +| +$/g, '').normalize('NFC');
        var email = input.email || '';
        var phone = input.phone || '';
        var fields = {};
        if (name === '') {
            fields.name = rules.name.required;
        } else if (Array.from(name).length > rules.name.maxLength) {
            fields.name = rules.name.tooLong;
        } else if (!matches(rules.name.pattern, name)) {
            fields.name = rules.name.invalid;
        }
        if (email === '') {
            fields.email = rules.email.required;
        } else if (/[^\x00-\x7F]/.test(email)) {
            fields.email = rules.email.unsupported;
        } else if (email.length > rules.email.maxLength
            || email.split('@')[0].length > rules.email.localMaxLength
            || !matches(rules.email.pattern, email)) {
            fields.email = rules.email.invalid;
        }
        if (phone !== '' && !matches(rules.phone.pattern, phone)) {
            fields.phone = rules.phone.invalid;
        }
        return { fields: fields, data: { name: name, email: email, phone: phone } };
    }
    return { validate: validate };
}));

const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../../public/assets/validation-rules.json');
const fixtures = require('../fixtures/validation.json');
const { validate } = require('../../public/assets/js/validation.js');

for (const fixture of fixtures) {
    test(fixture.label, () => {
        const result = validate(fixture.input, rules);
        assert.deepEqual(Object.keys(result.fields), fixture.errors);
        if (fixture.name) assert.equal(result.data.name, fixture.name);
    });
}

<?php

declare(strict_types=1);

use RedEMC\Exception\ValidationException;
use RedEMC\Validation\PersonValidator;

$validator = new PersonValidator();
$fixtures = json_decode(file_get_contents(__DIR__ . '/../fixtures/validation.json'), true, 32, JSON_THROW_ON_ERROR);
foreach ($fixtures as $case) {
    try {
        $data = $validator->validate($case['input']);
        check($case['errors'] === [], $case['label'] . ': accepted');
        if (isset($case['name'])) {
            check($data->name === $case['name'], $case['label'] . ': normalized value');
        }
    } catch (ValidationException $error) {
        check(array_keys($error->fields) === $case['errors'], $case['label'] . ': expected fields');
    }
}
foreach (['name', 'email', 'phone'] as $field) {
    foreach ([[], null, 123, true] as $value) {
        try {
            $validator->validate(array_replace(['name' => 'Ana', 'email' => 'a@example.com'], [$field => $value]));
            check(false, 'Reject non-string ' . $field);
        } catch (InvalidArgumentException) {
            check(true, 'Reject non-string ' . $field);
        }
    }
}

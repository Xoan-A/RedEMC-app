<?php

declare(strict_types=1);

namespace RedEMC\Validation;

use InvalidArgumentException;
use Normalizer;
use RedEMC\Data\PersonData;
use RedEMC\Exception\ValidationException;

final class PersonValidator
{
    private array $rules;

    public function __construct()
    {
        $this->rules = json_decode(
            file_get_contents(dirname(__DIR__, 2) . '/public/assets/validation-rules.json'),
            true,
            32,
            JSON_THROW_ON_ERROR,
        );
    }

    public function validate(array $input): PersonData
    {
        $this->assertStringFields($input);
        $name = $input['name'] ?? '';
        $email = $input['email'] ?? '';
        $phone = $input['phone'] ?? '';
        if (!mb_check_encoding($name, 'UTF-8')) {
            throw new InvalidArgumentException('La codificación del nombre no es válida.');
        }
        $name = Normalizer::normalize(trim($name, ' '), Normalizer::FORM_C);
        $errors = array_filter([
            'name' => $this->nameError($name),
            'email' => $this->emailError($email),
            'phone' => $phone !== '' && !$this->matches('phone', $phone) ? $this->rules['phone']['invalid'] : null,
        ], static fn (?string $error): bool => $error !== null);
        if ($errors !== []) {
            throw new ValidationException($errors);
        }
        return new PersonData($name, $email, $phone === '' ? null : $phone);
    }

    private function assertStringFields(array $input): void
    {
        foreach (['name', 'email', 'phone'] as $field) {
            if (array_key_exists($field, $input) && !is_string($input[$field])) {
                throw new InvalidArgumentException('Los campos deben contener texto.');
            }
        }
    }

    private function nameError(string $name): ?string
    {
        if ($name === '') {
            return $this->rules['name']['required'];
        }
        if (mb_strlen($name, 'UTF-8') > $this->rules['name']['maxLength']) {
            return $this->rules['name']['tooLong'];
        }
        return $this->matches('name', $name) ? null : $this->rules['name']['invalid'];
    }

    private function emailError(string $email): ?string
    {
        if ($email === '') {
            return $this->rules['email']['required'];
        }
        if (preg_match('/[ \t\r\n\f\v]/', $email)) {
            return $this->rules['email']['whitespace'];
        }
        if (preg_match('/[^\x00-\x7F]/', $email)) {
            return $this->rules['email']['unsupported'];
        }
        if (strlen($email) > $this->rules['email']['maxLength']) {
            return $this->rules['email']['tooLong'];
        }
        if (strlen(explode('@', $email, 2)[0]) > $this->rules['email']['localMaxLength']) {
            return $this->rules['email']['localTooLong'];
        }
        return $this->matches('email', $email) ? null : $this->rules['email']['invalid'];
    }

    private function matches(string $field, string $value): bool
    {
        $pattern = str_replace('~', '\~', $this->rules[$field]['pattern']);
        return preg_match('~\A(?:' . $pattern . ')\z~u', $value) === 1;
    }
}

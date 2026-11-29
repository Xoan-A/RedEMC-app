<?php

declare(strict_types=1);

use RedEMC\Data\PersonData;
use RedEMC\Exception\ConflictException;
use RedEMC\Repository\PersonRepository;
use RedEMC\Service\PersonService;
use RedEMC\Validation\PersonValidator;

// 00-schema.php establishes the isolated database and leaves it empty.
$repository = new PersonRepository($pdo);
$service = new PersonService(new PersonValidator(), $repository);
$empty = $repository->paginate(1);
check($empty['data'] === [] && $empty['pagination']['total_pages'] === 0, 'Empty page metadata');
$first = $service->create(['name' => 'María Núñez', 'email' => "o'hara@example.com", 'phone' => '097680102']);
check(is_string($first['id']), 'BIGINT IDs serialized without JavaScript precision loss');
check($first['phone'] === '097680102', 'Phone preserves initial zero');
check(str_ends_with($first['created_at'], 'Z'), 'Date serialized as UTC');
try {
    $service->create(['name' => 'Ana', 'email' => "O'HARA@EXAMPLE.COM", 'phone' => '097680102']);
    check(false, 'Duplicate service request rejected');
} catch (ConflictException $error) {
    check(array_keys($error->fields) === ['email', 'phone'], 'Both duplicate fields identified');
    check($error->fields === [
        'email' => 'Este email ya está registrado.',
        'phone' => 'Este teléfono ya está registrado.',
    ], 'Duplicates describe each rejected field without format errors');
}
// Bypass precheck to verify the actual race-conflict recovery path.
try {
    $repository->create(new PersonData('Ana', "O'HARA@EXAMPLE.COM", null));
    check(false, 'Database conflict translated');
} catch (ConflictException $error) {
    check($error->fields === ['email' => 'Este email ya está registrado.'], 'UNIQUE violation translated to precise field conflict');
}
for ($i = 0; $i < 16; $i++) {
    $service->create(['name' => 'Ana', 'email' => 'person' . $i . '@example.com']);
}
$pdo->exec("UPDATE people SET created_at = '2026-11-27 12:00:00.000000'");
$one = $repository->paginate(1);
$two = $repository->paginate(2);
$three = $repository->paginate(99999999);
check(count($one['data']) === 8 && count($two['data']) === 8 && count($three['data']) === 1, '17 rows paginate 8/8/1');
check($three['pagination']['page'] === 3, 'Out-of-range page clamped');
$ids = array_merge(array_column($one['data'], 'id'), array_column($two['data'], 'id'), array_column($three['data'], 'id'));
check(count(array_unique($ids)) === 17, 'No omissions or overlaps across pages');
check((int) $ids[0] > (int) $ids[1], 'Timestamp tie resolved by descending id');
$pdo->exec('TRUNCATE TABLE people');

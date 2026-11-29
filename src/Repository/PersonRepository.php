<?php

declare(strict_types=1);

namespace RedEMC\Repository;

use DateTimeImmutable;
use DateTimeZone;
use PDO;
use PDOException;
use RedEMC\Data\PersonData;
use RedEMC\Exception\ConflictException;
use RuntimeException;

final readonly class PersonRepository implements PersonStore
{
    public const PAGE_SIZE = 8;

    public function __construct(private PDO $pdo)
    {
    }

    public function conflicts(PersonData $person): array
    {
        $fields = [];
        $email = $this->pdo->prepare('SELECT id FROM people WHERE email = ? LIMIT 1');
        $email->execute([$person->email]);
        if ($email->fetchColumn() !== false) {
            $fields['email'] = 'Este email ya está registrado.';
        }
        if ($person->phone !== null) {
            $phone = $this->pdo->prepare('SELECT id FROM people WHERE phone = ? LIMIT 1');
            $phone->execute([$person->phone]);
            if ($phone->fetchColumn() !== false) {
                $fields['phone'] = 'Este teléfono ya está registrado.';
            }
        }
        return $fields;
    }

    public function create(PersonData $person): array
    {
        try {
            $query = $this->pdo->prepare('INSERT INTO people (name, email, phone) VALUES (?, ?, ?)');
            $query->execute([$person->name, $person->email, $person->phone]);
        } catch (PDOException $error) {
            if ((int) ($error->errorInfo[1] ?? 0) !== 1062) {
                throw $error;
            }
            // UNIQUE is authoritative even when two callers passed the precheck.
            $fields = $this->conflicts($person);
            if ($fields === []) {
                throw $error;
            }
            throw new ConflictException($fields);
        }
        $query = $this->pdo->prepare('SELECT id, name, email, phone, created_at FROM people WHERE id = ?');
        $query->execute([$this->pdo->lastInsertId()]);
        $row = $query->fetch();
        if ($row === false) {
            throw new RuntimeException('Inserted record could not be retrieved.');
        }
        return $this->serialize($row);
    }

    public function paginate(int $page): array
    {
        $total = (int) $this->pdo->query('SELECT COUNT(*) FROM people')->fetchColumn();
        $pages = (int) ceil($total / self::PAGE_SIZE);
        $page = max(1, min($page, max(1, $pages)));
        $query = $this->pdo->prepare(
            'SELECT id, name, email, phone, created_at FROM people '
            . 'ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset',
        );
        $query->bindValue(':limit', self::PAGE_SIZE, PDO::PARAM_INT);
        $query->bindValue(':offset', ($page - 1) * self::PAGE_SIZE, PDO::PARAM_INT);
        $query->execute();
        return [
            'data' => array_map($this->serialize(...), $query->fetchAll()),
            'pagination' => [
                'page' => $page,
                'page_size' => self::PAGE_SIZE,
                'total' => $total,
                'total_pages' => $pages,
            ],
        ];
    }

    private function serialize(array $row): array
    {
        // IDs remain strings: BIGINT can exceed JavaScript's safe integer range.
        $row['id'] = (string) $row['id'];
        $row['created_at'] = (new DateTimeImmutable($row['created_at'], new DateTimeZone('UTC')))
            ->format('Y-m-d\TH:i:s.u\Z');
        return $row;
    }
}

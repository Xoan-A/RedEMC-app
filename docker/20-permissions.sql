REVOKE ALL PRIVILEGES ON redemc.* FROM 'redemc'@'%';
GRANT SELECT, INSERT ON redemc.* TO 'redemc'@'%';
-- Isolated database for automated tests; never used by the normal application.
CREATE DATABASE IF NOT EXISTS redemc_test
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT SELECT, INSERT ON redemc_test.* TO 'redemc'@'%';

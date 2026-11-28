USE redemc;
SOURCE /docker-entrypoint-initdb.d/10-schema.sql;
REVOKE ALL PRIVILEGES ON redemc.* FROM 'redemc'@'%';
GRANT SELECT, INSERT ON redemc.* TO 'redemc'@'%';
GRANT UPDATE, DELETE ON redemc.rate_limits TO 'redemc'@'%';
-- Isolated database for automated tests; never used by the normal application.
CREATE DATABASE IF NOT EXISTS redemc_test
    CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE redemc_test;
SOURCE /docker-entrypoint-initdb.d/10-schema.sql;
GRANT SELECT, INSERT ON redemc_test.* TO 'redemc'@'%';
GRANT UPDATE, DELETE ON redemc_test.rate_limits TO 'redemc'@'%';

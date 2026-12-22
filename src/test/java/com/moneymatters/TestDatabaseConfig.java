package com.moneymatters;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.Map;
import java.util.UUID;

/**
 * Forces every test onto a private in-memory database and switches the AI key off.
 *
 * It is added first, so it beats environment variables: running the tests in a shell that has the
 * production .env loaded cannot touch the real database. Registered in META-INF/spring.factories.
 */
public class TestDatabaseConfig implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        environment.getPropertySources().addFirst(new MapPropertySource("forced-test-database", Map.of(
            // A new name per context: one context closing must not drop tables another is using
            "spring.datasource.url", "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
            "spring.datasource.driver-class-name", "org.h2.Driver",
            "spring.datasource.username", "sa",
            "spring.datasource.password", "",
            "spring.jpa.database-platform", "org.hibernate.dialect.H2Dialect",
            "spring.jpa.hibernate.ddl-auto", "create-drop",
            "nvidia.api-key", "")));
    }
}

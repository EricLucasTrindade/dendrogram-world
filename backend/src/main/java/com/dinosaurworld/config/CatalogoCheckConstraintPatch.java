package com.dinosaurworld.config;

import com.dinosaurworld.domain.enums.Catalogo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Hibernate ddl-auto=update não amplia o CHECK de catalogo no PostgreSQL
 * quando entra um valor novo no enum (ex.: AVES_BRASIL).
 */
@Component
@Order(5)
public class CatalogoCheckConstraintPatch implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(CatalogoCheckConstraintPatch.class);
    private static final String CONSTRAINT = "taxon_catalogo_check";

    private final JdbcTemplate jdbc;

    public CatalogoCheckConstraintPatch(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!tabelaExiste()) {
            return;
        }
        String lista = valoresPermitidos();
        try {
            jdbc.execute("ALTER TABLE taxon DROP CONSTRAINT IF EXISTS " + CONSTRAINT);
            jdbc.execute(
                    "ALTER TABLE taxon ADD CONSTRAINT " + CONSTRAINT
                            + " CHECK (catalogo IS NULL OR catalogo IN (" + lista + "))");
            LOG.info("Restrição {} atualizada com os catálogos atuais.", CONSTRAINT);
        } catch (Exception e) {
            LOG.warn("Não foi possível atualizar {}: {}", CONSTRAINT, e.getMessage());
        }
    }

    private boolean tabelaExiste() {
        Integer n = jdbc.queryForObject(
                """
                SELECT COUNT(*) FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'taxon'
                """,
                Integer.class);
        return n != null && n > 0;
    }

    private static String valoresPermitidos() {
        StringBuilder sb = new StringBuilder();
        for (Catalogo catalogo : Catalogo.values()) {
            if (sb.length() > 0) {
                sb.append(", ");
            }
            sb.append('\'').append(catalogo.name()).append('\'');
        }
        return sb.toString();
    }
}

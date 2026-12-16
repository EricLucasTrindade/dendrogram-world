package com.dinosaurworld.config.seed;

import com.dinosaurworld.domain.enums.Catalogo;
import com.dinosaurworld.domain.enums.TipoTaxon;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AbelhasCsvTest {

    @Test
    void seedAbelhas_temGeneroEspecieDoBrasil() throws Exception {
        ClassPathResource recurso = new ClassPathResource("seed/abelhas-brasil.csv");
        List<ReptileCsv.Linha> linhas;
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(recurso.getInputStream(), StandardCharsets.UTF_8))) {
            linhas = ReptileCsv.ler(reader);
        }
        assertTrue(linhas.size() > 50, "piloto de abelhas enxuto demais: " + linhas.size());

        ReptileCsv.Linha jatai = null;
        int especies = 0;
        int generos = 0;
        int comEstados = 0;
        for (ReptileCsv.Linha linha : linhas) {
            assertEquals(Catalogo.ABELHAS_BRASIL, linha.catalogo());
            if ("Tetragonisca angustula".equals(linha.nome())) {
                jatai = linha;
            }
            if (linha.tipo() == TipoTaxon.SPECIES) {
                especies++;
                assertEquals("BR", linha.paisCodigo());
                assertEquals("Brasil", linha.paisNome());
                if (linha.estados() != null) {
                    comEstados++;
                }
            }
            if (linha.tipo() == TipoTaxon.GENUS) {
                generos++;
                assertEquals("Meliponini", linha.pai());
            }
        }
        assertTrue(generos >= 10, "gêneros: " + generos);
        assertTrue(especies > 80, "espécies: " + especies);
        // GBIF não cobre 100%: nomes sem ocorrência geográfica ficam vazios.
        assertTrue(comEstados > 100, "espécies com estados: " + comEstados);
        assertEquals(TipoTaxon.SPECIES, jatai.tipo());
        assertEquals("Tetragonisca", jatai.pai());
        assertTrue(jatai.estados().contains("SP"), "estados da jataí: " + jatai.estados());
    }
}

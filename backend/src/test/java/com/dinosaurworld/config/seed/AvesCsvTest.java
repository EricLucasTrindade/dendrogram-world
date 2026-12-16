package com.dinosaurworld.config.seed;

import com.dinosaurworld.domain.enums.Catalogo;
import com.dinosaurworld.domain.enums.Dieta;
import com.dinosaurworld.domain.enums.TipoTaxon;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AvesCsvTest {

    @Test
    void seedCbro_temOrdemFamiliaEspecieDoBrasil() throws Exception {
        ClassPathResource recurso = new ClassPathResource("seed/aves-brasil.csv");
        List<ReptileCsv.Linha> linhas;
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(recurso.getInputStream(), StandardCharsets.UTF_8))) {
            linhas = ReptileCsv.ler(reader);
        }
        assertTrue(linhas.size() > 2500, "piloto CBRO enxuto demais: " + linhas.size());

        ReptileCsv.Linha rhea = null;
        int especies = 0;
        int comDieta = 0;
        int comEstados = 0;
        for (ReptileCsv.Linha linha : linhas) {
            assertEquals(Catalogo.AVES_BRASIL, linha.catalogo());
            if ("Rhea americana".equals(linha.nome())) {
                rhea = linha;
            }
            if (linha.tipo() == TipoTaxon.SPECIES) {
                especies++;
                assertEquals("BR", linha.paisCodigo());
                assertEquals("Brasil", linha.paisNome());
                if (linha.dieta() != null) {
                    comDieta++;
                }
                if (linha.estados() != null) {
                    comEstados++;
                }
            }
        }
        assertTrue(especies > 1500, "espécies: " + especies);
        assertEquals(TipoTaxon.SPECIES, rhea.tipo());
        assertEquals("Rhea", rhea.pai());
        // AVONET (dieta) e GBIF (estados) não cobrem 100%: nomes novos do CBRO ficam vazios.
        assertTrue(comDieta > 1900, "espécies com dieta: " + comDieta);
        assertTrue(comEstados > 1700, "espécies com estados: " + comEstados);
        assertEquals(Dieta.ONIVORO, rhea.dieta());
        assertTrue(rhea.estados().contains("MT"), "estados da ema: " + rhea.estados());
    }
}

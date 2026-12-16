package com.dinosaurworld.config;

import com.dinosaurworld.config.seed.ReptileCsv;
import com.dinosaurworld.domain.Taxon;
import com.dinosaurworld.domain.enums.Catalogo;
import com.dinosaurworld.domain.enums.TipoTaxon;
import com.dinosaurworld.repository.TaxonRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Leva estados do CSV das abelhas para um banco em que o catálogo já
 * existia antes dessa coluna (o {@link AbelhasRosterLoader} ignora a carga
 * quando a raiz existe). Só preenche campo nulo — correção manual fica.
 */
@Component
@Order(19)
public class AbelhasSeedSync implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(AbelhasSeedSync.class);
    private static final String RECURSO = "seed/abelhas-brasil.csv";

    private final TaxonRepository repository;

    public AbelhasSeedSync(TaxonRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<Taxon> abelhas = repository.findByCatalogoOrderByOrdemAscNomeAsc(Catalogo.ABELHAS_BRASIL);
        if (abelhas.isEmpty()) {
            return;
        }
        Map<String, ReptileCsv.Linha> porChave = lerSeed();
        if (porChave.isEmpty()) {
            return;
        }
        int estados = 0;
        List<Taxon> alterados = new ArrayList<Taxon>();
        for (Taxon taxon : abelhas) {
            if (taxon.getTipo() != TipoTaxon.GENUS && taxon.getTipo() != TipoTaxon.SPECIES) {
                continue;
            }
            ReptileCsv.Linha linha = porChave.get(chave(taxon.getTipo(), taxon.getNome()));
            if (linha == null) {
                continue;
            }
            if (taxon.getEstados() == null && linha.estados() != null) {
                taxon.setEstados(linha.estados());
                estados++;
                alterados.add(taxon);
            }
        }
        if (!alterados.isEmpty()) {
            repository.saveAll(alterados);
        }
        LOG.info("Abelhas: {} listas de estados completadas a partir do seed.", estados);
    }

    private static Map<String, ReptileCsv.Linha> lerSeed() {
        Map<String, ReptileCsv.Linha> porChave = new HashMap<String, ReptileCsv.Linha>();
        ClassPathResource recurso = new ClassPathResource(RECURSO);
        if (!recurso.exists()) {
            return porChave;
        }
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(recurso.getInputStream(), StandardCharsets.UTF_8))) {
            for (ReptileCsv.Linha linha : ReptileCsv.ler(reader)) {
                if (linha.catalogo() == Catalogo.ABELHAS_BRASIL) {
                    porChave.putIfAbsent(chave(linha.tipo(), linha.nome()), linha);
                }
            }
        } catch (Exception e) {
            LOG.warn("Não foi possível ler {}: {}", RECURSO, e.getMessage());
        }
        return porChave;
    }

    private static String chave(TipoTaxon tipo, String nome) {
        return tipo.name() + ":" + nome.toLowerCase(Locale.ROOT);
    }
}

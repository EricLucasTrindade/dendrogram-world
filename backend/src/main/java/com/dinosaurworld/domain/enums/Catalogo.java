package com.dinosaurworld.domain.enums;

/**
 * Qual árvore o registro pertence. SAUROPSIDA não é persistido:
 * só agrega os ramos na resposta de GET /arvore.
 */
public enum Catalogo {
    SAUROPSIDA,
    DINOSAUROMORPHA,
    PTEROSAURIA,
    SAUROPTERYGIA,
    MOSASAURIA,
    ICTIOSSAUROMORPHA,
    /** Aves atuais do Brasil. Fora de ramos(): não entra na raiz Sauropsida. */
    AVES_BRASIL,
    /** Abelhas nativas sem ferrão do Brasil. Fora de ramos(): não entra na raiz Sauropsida. */
    ABELHAS_BRASIL;

    /**
     * Ramos gravados na tabela. Sauropsida fica de fora — não tem seed próprio.
     */
    public static Catalogo[] ramos() {
        return new Catalogo[] {
            DINOSAUROMORPHA,
            PTEROSAURIA,
            SAUROPTERYGIA,
            MOSASAURIA,
            ICTIOSSAUROMORPHA
        };
    }

    /**
     * Nome da raiz gravada. Nulo em Sauropsida e nos dinossauros.
     * O loader de répteis só cria raiz se o CSV dele tiver linhas desse catálogo.
     */
    public String nomeRaiz() {
        if (this == PTEROSAURIA) {
            return "Pterosauria";
        }
        if (this == SAUROPTERYGIA) {
            return "Sauropterygia";
        }
        if (this == MOSASAURIA) {
            return "Mosasauroidea";
        }
        if (this == ICTIOSSAUROMORPHA) {
            return "Ichthyosauromorpha";
        }
        if (this == AVES_BRASIL) {
            return "Aves";
        }
        if (this == ABELHAS_BRASIL) {
            return "Meliponini";
        }
        return null;
    }
}

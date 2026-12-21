#!/usr/bin/env python3
"""Vérifie un guide des règles Mon Petit Grenier avant import.

Usage :
    python3 -I check_guide.py guide.json
    python3 -I check_guide.py guide.json --source livret.txt [--source autre.txt]
    python3 -I check_guide.py --echantillon guide.json

Sortie :
    ERREUR   l'app refusera le fichier : corrige, puis relance jusqu'à
             « 0 erreur(s) bloquante(s) ».
    CONSEIL  indication à examiner (règle de rédaction du SKILL.md), pas une
             obligation de modifier le classement.

Le script reprend, règle par règle, le validateur de l'app
(src/lib/validation/rules-guide.ts) : un guide sans ERREUR ici passe
l'import. Il accepte formatVersion "1", "2" et "3" ; tout guide v1 reste valide.
Les champs v2 (facultatifs) :
    jeu.aNePasConfondre, jeu.mecaniqueSignature, jeu.modesDisponibles,
    jeu.bienDemarrer, jeu.decompte ; fiche.spoiler, fiche.joueurs, fiche.modes ;
    bloc.joueurs, bloc.modes ; blocs "iconographie" et "arbre".
Les ajouts v3 (facultatifs, mise en forme) :
    blocs "titre", "encadre", "suite", "chiffres", "points" ;
    surligné ==texte== dans les textes ; 12 icônes de plus.

Code de sortie : 0 sans erreur, 1 avec au moins une erreur, 2 si le fichier
est illisible.

Aucune dépendance : Python 3.8+ seul.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import Counter

FORMAT_VERSIONS = ("1", "2", "3")
ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
LINK_RE = re.compile(r"\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]")
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
ORIGINE_MAX = 40
ICONS = (
    "but", "tour", "mise-en-place", "actions", "combat", "cartes", "plateau",
    "ressources", "des", "score", "fin", "faction", "variante", "regles",
    # v3
    "joueurs", "temps", "deplacement", "construire", "echange", "vision",
    "interdit", "cle", "eclair", "soin", "attention", "valide",
)
GROUPS = ("bases", "mecaniques", "roles", "opposition", "extensions", "fin-aides")
STATUTS = ("brouillon", "valide")
ETATS = ("couvert", "partiel", "absent")
V1_BLOCKS = ("p", "warn", "ul", "ol", "steps", "ex", "table")
V2_BLOCKS = ("iconographie", "arbre")
V3_BLOCKS = ("titre", "encadre", "suite", "chiffres", "points")
ENCADRE_TONS = ("regle", "astuce", "info", "exception")
PREMIERE_PARTIE_TYPES = ("apprendre", "table")
MARK_RE = re.compile(r"==(.+?)==")
MAX_PLAYERS = 20


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.advice: list[str] = []

    def error(self, where: str, msg: str) -> None:
        self.errors.append(f"{where} : {msg}" if where else msg)

    def conseil(self, where: str, msg: str) -> None:
        self.advice.append(f"{where} : {msg}" if where else msg)


# ─── Types élémentaires (mêmes règles que Zod) ──────────────────────────

def is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def check_text(r: Report, where: str, v, required=True) -> bool:
    """Texte non vide (z.string().min(1))."""
    if v is None:
        if required:
            r.error(where, "champ obligatoire manquant")
        return False
    if not isinstance(v, str):
        r.error(where, f"texte attendu, trouvé {type(v).__name__}")
        return False
    if v == "":
        r.error(where, "texte vide (omets le champ s'il n'a pas de contenu)")
        return False
    return True


def check_string(r: Report, where: str, v) -> bool:
    """Texte, vide accepté (z.string())."""
    if not isinstance(v, str):
        r.error(where, f"texte attendu, trouvé {type(v).__name__}")
        return False
    return True


def check_id(r: Report, where: str, v) -> bool:
    if not isinstance(v, str):
        r.error(where, f"identifiant attendu (texte), trouvé {type(v).__name__}")
        return False
    if not ID_RE.match(v):
        r.error(where, f"identifiant « {v} » invalide : a-z, 0-9 et tirets, sans accent ni tiret double")
        return False
    return True


def check_list(r: Report, where: str, v, min_len=0, required=False):
    """Liste (absente = [] si facultative). Retourne la liste ou []."""
    if v is None:
        if required:
            r.error(where, "liste obligatoire manquante")
        return []
    if not isinstance(v, list):
        r.error(where, f"liste attendue, trouvé {type(v).__name__}")
        return []
    if len(v) < min_len:
        r.error(where, f"au moins {min_len} élément(s) attendu(s)")
    return v


def check_obj(r: Report, where: str, v, required=True):
    if v is None:
        if required:
            r.error(where, "objet obligatoire manquant")
        return None
    if not isinstance(v, dict):
        r.error(where, f"objet attendu, trouvé {type(v).__name__}")
        return None
    return v


def check_id_list(r: Report, where: str, v) -> list[str]:
    out = []
    for i, x in enumerate(check_list(r, where, v)):
        if check_id(r, f"{where}[{i}]", x):
            out.append(x)
    return out


# ─── Blocs de contenu ───────────────────────────────────────────────────

def block_texts(b: dict) -> list[str]:
    """Tous les textes d'un bloc (contrôle des liens, recherche)."""
    t = b.get("t")
    x = b.get("x")
    out: list = []
    if t in ("p", "warn", "titre"):
        out = [x]
    elif t in ("ul", "ol"):
        out = x if isinstance(x, list) else []
    elif t in ("encadre", "suite"):
        out = ([b.get("titre")] if b.get("titre") else []) + (x if isinstance(x, list) else [x])
    elif t == "chiffres":
        for c in x if isinstance(x, list) else []:
            if isinstance(c, dict):
                out += [c.get("valeur"), c.get("label")]
    elif t == "points":
        out = [p.get("x") for p in x if isinstance(p, dict)] if isinstance(x, list) else []
    elif t == "steps":
        out = [s.get("x") for s in x if isinstance(s, dict)] if isinstance(x, list) else []
    elif t == "ex":
        out = x if isinstance(x, list) else [x]
    elif t == "table":
        head = b.get("head") if isinstance(b.get("head"), list) else []
        rows = b.get("rows") if isinstance(b.get("rows"), list) else []
        out = head + [c for row in rows if isinstance(row, list) for c in row]
    elif t == "iconographie":
        for it in b.get("items") or []:
            if isinstance(it, dict):
                out += [it.get("symbole"), it.get("nom"), it.get("effet")]
    elif t == "arbre":
        out = [b.get("racine")]
        for br in b.get("branches") or []:
            if isinstance(br, dict):
                out += [br.get("condition"), br.get("resultat")]
    return [s for s in out if isinstance(s, str)]


def check_filters(r: Report, where: str, obj: dict, used: dict) -> None:
    """joueurs / modes (v2) sur une fiche ou un bloc."""
    if "joueurs" in obj:
        j = check_list(r, f"{where} joueurs", obj["joueurs"], min_len=1)
        for k, n in enumerate(j):
            if not is_int(n) or not 1 <= n <= MAX_PLAYERS:
                r.error(f"{where} joueurs[{k}]", f"nombre entier de 1 à {MAX_PLAYERS} attendu, trouvé {n!r}")
        used["v2"] = True
    if "modes" in obj:
        ms = check_list(r, f"{where} modes", obj["modes"], min_len=1)
        for k, m in enumerate(ms):
            if check_id(r, f"{where} modes[{k}]", m):
                used["modes"].append((where, m))
        used["v2"] = True


def check_block(r: Report, where: str, b, used: dict) -> None:
    if not isinstance(b, dict):
        r.error(where, f"bloc attendu (objet), trouvé {type(b).__name__}")
        return
    t = b.get("t")
    if t not in V1_BLOCKS + V2_BLOCKS + V3_BLOCKS:
        hint = ' (écris "ex", jamais "example")' if t == "example" else ""
        r.error(where, f"type de bloc « {t} » inconnu{hint} ; attendu : {', '.join(V1_BLOCKS + V2_BLOCKS + V3_BLOCKS)}")
        return
    if t in V2_BLOCKS:
        used["v2"] = True
    if t in V3_BLOCKS:
        used["v3"] = True
    x = b.get("x")
    if t in ("p", "warn"):
        check_text(r, f"{where} ({t}) x", x)
    elif t in ("ul", "ol"):
        for k, item in enumerate(check_list(r, f"{where} ({t}) x", x, min_len=1, required=True)):
            check_text(r, f"{where} ({t}) x[{k}]", item)
    elif t == "steps":
        for k, s in enumerate(check_list(r, f"{where} (steps) x", x, min_len=1, required=True)):
            s = check_obj(r, f"{where} (steps) x[{k}]", s)
            if s is not None:
                if "k" not in s:
                    r.error(f"{where} (steps) x[{k}]", "champ « k » manquant")
                else:
                    check_string(r, f"{where} (steps) x[{k}].k", s["k"])
                check_text(r, f"{where} (steps) x[{k}].x", s.get("x"))
    elif t == "ex":
        if "o" in b and not isinstance(b["o"], str):
            r.error(f"{where} (ex) o", "texte attendu")
        if isinstance(x, list):
            if len(x) < 1:
                r.error(f"{where} (ex) x", "au moins 1 élément attendu")
            for k, item in enumerate(x):
                check_text(r, f"{where} (ex) x[{k}]", item)
        else:
            check_text(r, f"{where} (ex) x", x)
    elif t == "table":
        for k, h in enumerate(check_list(r, f"{where} (table) head", b.get("head"), min_len=1, required=True)):
            if not isinstance(h, str):
                r.error(f"{where} (table) head[{k}]", "une cellule est toujours un texte")
        for k, row in enumerate(check_list(r, f"{where} (table) rows", b.get("rows"), min_len=1, required=True)):
            for c, cell in enumerate(check_list(r, f"{where} (table) rows[{k}]", row, required=True)):
                if not isinstance(cell, str):
                    r.error(f"{where} (table) rows[{k}][{c}]", f"une cellule est toujours un texte (\"{cell}\", pas {cell})")
    elif t == "iconographie":
        for k, it in enumerate(check_list(r, f"{where} (iconographie) items", b.get("items"), min_len=1, required=True)):
            it = check_obj(r, f"{where} (iconographie) items[{k}]", it)
            if it is not None:
                for f in ("symbole", "nom", "effet"):
                    check_text(r, f"{where} (iconographie) items[{k}].{f}", it.get(f))
    elif t == "titre":
        check_text(r, f"{where} (titre) x", x)
        if "icone" in b and b["icone"] not in ICONS:
            r.error(f"{where} (titre) icone", f"icône « {b['icone']} » inconnue ; attendu : {', '.join(ICONS)}")
    elif t == "encadre":
        if b.get("ton") not in ENCADRE_TONS:
            r.error(f"{where} (encadre) ton", f"ton « {b.get('ton')} » inconnu ; attendu : {', '.join(ENCADRE_TONS)}")
        if "titre" in b and check_text(r, f"{where} (encadre) titre", b["titre"]) and len(b["titre"]) > 60:
            r.error(f"{where} (encadre) titre", "60 caractères au plus")
        if isinstance(x, list):
            if len(x) < 1:
                r.error(f"{where} (encadre) x", "au moins 1 élément attendu")
            for k, item in enumerate(x):
                check_text(r, f"{where} (encadre) x[{k}]", item)
        else:
            check_text(r, f"{where} (encadre) x", x)
    elif t == "suite":
        if "titre" in b:
            check_text(r, f"{where} (suite) titre", b["titre"])
        for k, item in enumerate(check_list(r, f"{where} (suite) x", x, min_len=2, required=True)):
            check_text(r, f"{where} (suite) x[{k}]", item)
    elif t == "chiffres":
        items = check_list(r, f"{where} (chiffres) x", x, min_len=1, required=True)
        if len(items) > 6:
            r.error(f"{where} (chiffres) x", "6 chiffres au plus")
        for k, c in enumerate(items):
            c = check_obj(r, f"{where} (chiffres) x[{k}]", c)
            if c is not None:
                if check_text(r, f"{where} (chiffres) x[{k}].valeur", c.get("valeur")) and len(c["valeur"]) > 12:
                    r.error(f"{where} (chiffres) x[{k}].valeur", "12 caractères au plus (« 30 », « 2-4 », « ×2 »)")
                check_text(r, f"{where} (chiffres) x[{k}].label", c.get("label"))
    elif t == "points":
        for k, p in enumerate(check_list(r, f"{where} (points) x", x, min_len=1, required=True)):
            p = check_obj(r, f"{where} (points) x[{k}]", p)
            if p is not None:
                if p.get("icone") not in ICONS:
                    r.error(f"{where} (points) x[{k}].icone", f"icône « {p.get('icone')} » inconnue ; attendu : {', '.join(ICONS)}")
                check_text(r, f"{where} (points) x[{k}].x", p.get("x"))
    elif t == "arbre":
        check_text(r, f"{where} (arbre) racine", b.get("racine"))
        for k, br in enumerate(check_list(r, f"{where} (arbre) branches", b.get("branches"), min_len=1, required=True)):
            br = check_obj(r, f"{where} (arbre) branches[{k}]", br)
            if br is not None:
                for f in ("condition", "resultat"):
                    check_text(r, f"{where} (arbre) branches[{k}].{f}", br.get(f))
    check_filters(r, where, b, used)


def check_refs(r: Report, where: str, refs) -> list[str]:
    docs = []
    for k, ref in enumerate(check_list(r, f"{where} refs", refs)):
        ref = check_obj(r, f"{where} refs[{k}]", ref)
        if ref is None:
            continue
        if check_id(r, f"{where} refs[{k}].doc", ref.get("doc")):
            docs.append(ref["doc"])
        if "section" not in ref:
            r.error(f"{where} refs[{k}]", "champ « section » manquant")
        else:
            check_string(r, f"{where} refs[{k}].section", ref["section"])
        if "pages" in ref:
            for p, n in enumerate(check_list(r, f"{where} refs[{k}].pages", ref["pages"])):
                if not is_int(n) or n < 1:
                    r.error(f"{where} refs[{k}].pages[{p}]", f"nombre entier positif attendu, trouvé {n!r}")
    return docs


# ─── Contrôle complet ───────────────────────────────────────────────────

def check_guide(g, r: Report) -> dict:
    """Retourne un petit résumé utile aux conseils et à l'échantillon."""
    used = {"v2": False, "v3": False, "modes": []}
    if not isinstance(g, dict):
        r.error("", "le fichier doit contenir un objet JSON")
        return used

    version = g.get("formatVersion")
    if version is not None and version not in FORMAT_VERSIONS:
        r.error("formatVersion", f"version « {version} » inconnue : attendu \"1\", \"2\" ou \"3\"")
    if version is None:
        r.conseil("formatVersion", 'absent : écris "formatVersion": "1" (ou "2" si tu utilises des champs v2)')
    if "version" in g and not isinstance(g["version"], str):
        r.error("version", "texte attendu")

    statut = g.get("statut", "brouillon")
    if statut not in STATUTS:
        r.error("statut", f"« {statut} » invalide : attendu \"brouillon\"")
    elif statut == "valide":
        r.conseil("statut", 'écris "brouillon" : seule l\'app passe un guide à "valide", après relecture')

    # jeu
    jeu = check_obj(r, "jeu", g.get("jeu")) or {}
    if jeu:
        check_text(r, "jeu.nom", jeu.get("nom"))
        if "bggId" in jeu and (not is_int(jeu["bggId"]) or jeu["bggId"] < 1):
            r.error("jeu.bggId", "nombre entier positif attendu")
        for f in ("langue", "editionConnue", "perimetre", "choixPerimetre", "joueurs", "duree", "objectif", "commentGagner"):
            if f in jeu and not isinstance(jeu[f], str):
                r.error(f"jeu.{f}", "texte attendu")
        for k, p in enumerate(check_list(r, "jeu.principe", jeu.get("principe"))):
            check_text(r, f"jeu.principe[{k}]", p)
        if isinstance(jeu.get("joueurs"), str) and "joueur" in jeu["joueurs"].lower():
            r.conseil("jeu.joueurs", "sans le mot « joueurs » (l'app l'ajoute), ex. \"2 à 4\"")
        if "introduction" in jeu:
            intro = check_obj(r, "jeu.introduction", jeu["introduction"])
            if intro is not None:
                for f in ("titre", "objectif", "principe"):
                    check_text(r, f"jeu.introduction.{f}", intro.get(f))
                check_id(r, "jeu.introduction.fiche", intro.get("fiche"))
                example = check_obj(r, "jeu.introduction.exemple", intro.get("exemple"))
                if example is not None:
                    for f in ("titre", "texte"):
                        check_text(r, f"jeu.introduction.exemple.{f}", example.get(f))
                    check_id(r, "jeu.introduction.exemple.fiche", example.get("fiche"))
                    if "etapes" in example:
                        steps = check_list(r, "jeu.introduction.exemple.etapes", example["etapes"], min_len=2)
                        if len(steps) > 4:
                            r.error("jeu.introduction.exemple.etapes", "4 étapes maximum")
                        for k, step in enumerate(steps):
                            check_text(r, f"jeu.introduction.exemple.etapes[{k}]", step)
                decision = check_obj(r, "jeu.introduction.decision", intro.get("decision"))
                if decision is not None:
                    check_text(r, "jeu.introduction.decision.question", decision.get("question"))
                    check_id(r, "jeu.introduction.decision.fiche", decision.get("fiche"))
                    choices = check_list(r, "jeu.introduction.decision.choix", decision.get("choix"), min_len=2)
                    if len(choices) > 4:
                        r.error("jeu.introduction.decision.choix", "4 choix maximum")
                    correct = 0
                    for k, choice in enumerate(choices):
                        where = f"jeu.introduction.decision.choix[{k}]"
                        choice = check_obj(r, where, choice)
                        if choice is not None:
                            check_text(r, where + ".texte", choice.get("texte"))
                            check_text(r, where + ".explication", choice.get("explication"))
                            if not isinstance(choice.get("correct"), bool):
                                r.error(where + ".correct", "booléen attendu")
                            correct += choice.get("correct") is True
                    if correct != 1:
                        r.error("jeu.introduction.decision.choix", "une seule réponse correcte attendue")
        # v2
        if "aNePasConfondre" in jeu:
            used["v2"] = True
            for k, pair in enumerate(check_list(r, "jeu.aNePasConfondre", jeu["aNePasConfondre"])):
                pair = check_obj(r, f"jeu.aNePasConfondre[{k}]", pair)
                if pair is not None:
                    for f in ("notionA", "notionB", "explication"):
                        check_text(r, f"jeu.aNePasConfondre[{k}].{f}", pair.get(f))
        if "mecaniqueSignature" in jeu:
            used["v2"] = True
            check_id(r, "jeu.mecaniqueSignature", jeu["mecaniqueSignature"])
        if "modesDisponibles" in jeu:
            used["v2"] = True
            modes = check_list(r, "jeu.modesDisponibles", jeu["modesDisponibles"], min_len=1)
            for k, m in enumerate(modes):
                check_id(r, f"jeu.modesDisponibles[{k}]", m)
        if "bienDemarrer" in jeu:
            used["v2"] = True
            bd = check_obj(r, "jeu.bienDemarrer", jeu["bienDemarrer"])
            if bd is not None:
                for f in ("sourcesPV", "premiersTours", "lireAdversaires"):
                    if f in bd:
                        for k, t in enumerate(check_list(r, f"jeu.bienDemarrer.{f}", bd[f])):
                            check_text(r, f"jeu.bienDemarrer.{f}[{k}]", t)
                if "piegeDebutant" in bd:
                    check_text(r, "jeu.bienDemarrer.piegeDebutant", bd["piegeDebutant"])
        if "decompte" in jeu:
            used["v2"] = True
            for k, d in enumerate(check_list(r, "jeu.decompte", jeu["decompte"], min_len=1)):
                d = check_obj(r, f"jeu.decompte[{k}]", d)
                if d is not None:
                    check_id(r, f"jeu.decompte[{k}].id", d.get("id"))
                    check_text(r, f"jeu.decompte[{k}].nom", d.get("nom"))
                    if "aide" in d and not isinstance(d["aide"], str):
                        r.error(f"jeu.decompte[{k}].aide", "texte attendu")

    # modules
    modules = []
    for k, m in enumerate(check_list(r, "modules", g.get("modules"))):
        m = check_obj(r, f"modules[{k}]", m)
        if m is None:
            continue
        if check_id(r, f"modules[{k}].id", m.get("id")):
            modules.append(m["id"])
        check_text(r, f"modules[{k}].titre", m.get("titre"))
        for f in ("description", "avert"):
            if f in m and not isinstance(m[f], str):
                r.error(f"modules[{k}].{f}", "texte attendu")

    # boucle
    boucle = check_list(r, "boucle", g.get("boucle"))
    for k, b in enumerate(boucle):
        b = check_obj(r, f"boucle[{k}]", b)
        if b is None:
            continue
        check_text(r, f"boucle[{k}].texte", b.get("texte"))
        check_id_list(r, f"boucle[{k}].fiches", b.get("fiches"))
        texte = b.get("texte") if isinstance(b.get("texte"), str) else ""
        if texte and not texte.startswith("**"):
            r.conseil(f"boucle[{k}]", "commence par le nom de l'étape en gras (« **Aurore** : … »)")
        if len(texte.split()) > 20:
            r.conseil(f"boucle[{k}]", "une phrase de 20 mots au plus")

    # sources
    sources = []
    for k, s in enumerate(check_list(r, "sources", g.get("sources"))):
        s = check_obj(r, f"sources[{k}]", s)
        if s is None:
            continue
        if check_id(r, f"sources[{k}].id", s.get("id")):
            sources.append(s["id"])
        check_text(r, f"sources[{k}].titre", s.get("titre"))
        if "pages" in s and (not is_int(s["pages"]) or s["pages"] < 1):
            r.error(f"sources[{k}].pages", f"nombre TOTAL de pages, entier positif (ex. 24), trouvé {s['pages']!r}")
        for f in ("label", "fichier", "statut", "role", "note"):
            if f in s and not isinstance(s[f], str):
                r.error(f"sources[{k}].{f}", "texte attendu")

    # catégories
    cats = []
    cat_info = {}
    categories = check_list(r, "categories", g.get("categories"), min_len=1, required=True)
    for k, c in enumerate(categories):
        c = check_obj(r, f"categories[{k}]", c)
        if c is None:
            continue
        cid = c.get("id")
        where = f"Catégorie « {cid} »" if isinstance(cid, str) else f"categories[{k}]"
        if check_id(r, f"{where} id", cid):
            cats.append(cid)
            cat_info[cid] = c
        check_text(r, f"{where} titre", c.get("titre"))
        if "module" in c:
            check_id(r, f"{where} module", c["module"])
        else:
            r.conseil(where, "sans « module » : elle est rangée dans \"base\" ; indique-le")
        if "description" in c and not isinstance(c["description"], str):
            r.error(f"{where} description", "texte attendu")
        if "couleur" in c and not (isinstance(c["couleur"], str) and COLOR_RE.match(c["couleur"])):
            r.error(f"{where} couleur", "format #rrggbb attendu")
        if "icone" in c:
            if c["icone"] not in ICONS:
                r.error(f"{where} icone", f"« {c['icone']} » inconnue ; attendu : {', '.join(ICONS)}")
        else:
            r.conseil(where, "sans « icone » : choisis la plus proche dans la liste")
        if "groupe" in c and c["groupe"] not in GROUPS:
            r.error(f"{where} groupe", f"« {c['groupe']} » inconnu ; attendu : {', '.join(GROUPS)}")
        for f in ("faction", "profils"):
            if f in c and not isinstance(c[f], bool):
                r.error(f"{where} {f}", "true ou false attendu")
        if c.get("profils") and c.get("faction"):
            r.error(where, "« profils » et « faction » ne vont pas ensemble : garde l'un des deux")
        if c.get("faction"):
            if "groupe" in c:
                r.conseil(where, "un camp (\"faction\": true) n'a pas de « groupe »")
        else:
            if "groupe" not in c:
                r.conseil(where, "chaque catégorie qui n'est pas un camp a un « groupe »")
            if "couleur" in c:
                r.conseil(where, "« couleur » est réservée aux camps (\"faction\": true)")

    # parcours
    parcours = check_list(r, "parcoursDecouverte", g.get("parcoursDecouverte"))
    for k, p in enumerate(parcours):
        p = check_obj(r, f"parcoursDecouverte[{k}]", p)
        if p is None:
            continue
        where = f"Parcours « {p.get('titre')} »"
        check_text(r, f"{where} titre", p.get("titre"))
        if "module" in p:
            check_id(r, f"{where} module", p["module"])
        ids = check_list(r, f"{where} fiches", p.get("fiches"), min_len=1, required=True)
        for i, x in enumerate(ids):
            check_id(r, f"{where} fiches[{i}]", x)
        if isinstance(p.get("titre"), str) and re.match(r"^\s*\d+[.)-]", p["titre"]):
            r.conseil(where, "titre sans numéro : l'app numérote elle-même")
        if not 2 <= len(ids) <= 5:
            r.conseil(where, f"{len(ids)} fiche(s) : 2 à 5 par section")

    # fiches
    fiches = []
    fiche_by_id = {}
    for k, f in enumerate(check_list(r, "fiches", g.get("fiches"), min_len=1, required=True)):
        f = check_obj(r, f"fiches[{k}]", f)
        if f is None:
            continue
        fid = f.get("id")
        where = f"Fiche « {fid} »" if isinstance(fid, str) else f"fiches[{k}]"
        if check_id(r, f"{where} id", fid):
            fiches.append(fid)
            fiche_by_id[fid] = f
        check_text(r, f"{where} titre", f.get("titre"))
        check_id(r, f"{where} cat", f.get("cat"))
        if "accroche" in f:
            if not isinstance(f["accroche"], str):
                r.error(f"{where} accroche", "texte attendu")
        else:
            r.conseil(where, "sans « accroche » (une phrase de 12 mots au plus)")
        if "origine" in f:
            if not isinstance(f["origine"], str):
                r.error(f"{where} origine", "texte attendu")
            elif len(f["origine"]) > ORIGINE_MAX:
                r.error(f"{where} origine", f"{ORIGINE_MAX} caractères au plus")
        ess = check_list(r, f"{where} essentiel", f.get("essentiel"), min_len=1, required=True)
        if isinstance(f.get("essentiel"), list) and len(ess) == 0:
            pass  # déjà signalé (min 1)
        for i, b in enumerate(ess):
            check_block(r, f"{where} essentiel[{i}]", b, used)
            if isinstance(b, dict) and b.get("t") == "ul" and isinstance(b.get("x"), list) and len(b["x"]) > 4:
                r.conseil(f"{where} essentiel[{i}]", "liste de l'essentiel : 4 puces au plus")
            if isinstance(b, dict) and b.get("t") == "ex":
                r.conseil(f"{where} essentiel[{i}]", "pas d'exemple dans l'essentiel : mets-le dans « detail »")
        for i, b in enumerate(check_list(r, f"{where} detail", f.get("detail"))):
            check_block(r, f"{where} detail[{i}]", b, used)
        check_id_list(r, f"{where} liens", f.get("liens"))
        check_refs(r, where, f.get("refs"))
        check_id_list(r, f"{where} pv", f.get("pv"))
        if "spoiler" in f:
            used["v2"] = True
            if not isinstance(f["spoiler"], bool):
                r.error(f"{where} spoiler", "true ou false attendu")
        check_filters(r, where, f, used)

    # lexique
    for k, l in enumerate(check_list(r, "lexique", g.get("lexique"))):
        l = check_obj(r, f"lexique[{k}]", l)
        if l is None:
            continue
        where = f"Lexique « {l.get('terme')} »"
        check_text(r, f"{where} terme", l.get("terme"))
        if "def" not in l and "definition" in l:
            r.error(where, "le champ s'appelle « def », jamais « definition »")
        else:
            check_text(r, f"{where} def", l.get("def"))
        check_id_list(r, f"{where} fiches", l.get("fiches"))
        if "ref" in l and not isinstance(l["ref"], str):
            r.error(f"{where} ref", "texte attendu")

    # points à vérifier (deux formes acceptées : titre/texte ou sujet/probleme)
    pvs = []
    pv_list = check_list(r, "pointsAVerifier", g.get("pointsAVerifier"))
    for k, p in enumerate(pv_list):
        p = check_obj(r, f"pointsAVerifier[{k}]", p)
        if p is None:
            continue
        pid = p.get("id", f"pv-{k + 1}")
        titre = p.get("titre", p.get("sujet"))
        texte = p.get("texte", p.get("probleme"))
        where = f"Point à vérifier « {titre} »"
        if check_id(r, f"{where} id", pid):
            pvs.append(pid)
        check_text(r, f"{where} sujet (ou titre)", titre)
        check_text(r, f"{where} probleme (ou texte)", texte)
        for f in ("impact", "refs"):
            if f in p and not isinstance(p[f], str):
                r.error(f"{where} {f}", "texte attendu")
        check_id_list(r, f"{where} fiches", p.get("fiches"))
        check_id_list(r, f"{where} sources", p.get("sources"))

    # couverture
    for k, c in enumerate(check_list(r, "couverture", g.get("couverture"))):
        c = check_obj(r, f"couverture[{k}]", c)
        if c is None:
            continue
        check_text(r, f"couverture[{k}].sujet", c.get("sujet"))
        if c.get("etat") not in ETATS:
            r.error(f"couverture[{k}].etat", f"« {c.get('etat')} » invalide ; attendu : {', '.join(ETATS)}")
        if "note" in c and not isinstance(c["note"], str):
            r.error(f"couverture[{k}].note", "texte attendu")

    # questions (hors schéma dans l'app : une question mal formée est ignorée)
    for k, q in enumerate(g.get("questionsComprehension") or []):
        if not isinstance(q, dict) or not all(isinstance(q.get(f), str) and q.get(f) for f in ("question", "reponse")):
            r.conseil(f"questionsComprehension[{k}]", "question mal formée : l'app l'ignorera (« question » et « reponse » obligatoires)")
        elif not q.get("fiches"):
            r.conseil(f"questionsComprehension[{k}]", "cite au moins une fiche de la section qu'elle vérifie")

    # ─── Références croisées (comme findBrokenReferences) ───
    def unique(label, ids):
        for i, n in Counter(ids).items():
            if n > 1:
                r.error("", f"{label} en double : « {i} »")
        return set(ids)

    fset = unique("Fiche", fiches)
    cset = unique("Catégorie", cats)
    mset = unique("Module", modules)
    sset = unique("Source", sources)
    pset = unique("Point à vérifier", pvs)
    if isinstance(jeu.get("decompte"), list):
        unique("Catégorie de décompte", [d.get("id") for d in jeu["decompte"] if isinstance(d, dict)])

    def need(s, i, where, kind):
        if isinstance(i, str) and i not in s:
            r.error(where, f"{kind} introuvable « {i} »")

    def check_links(text, where):
        if isinstance(text, str):
            for m in LINK_RE.finditer(text):
                need(fset, m.group(1), where, "fiche liée")
            if "==" in MARK_RE.sub("", text):
                r.conseil(where, "surligné ==…== mal fermé : l'app affichera les « == » tels quels")

    for c in categories:
        if isinstance(c, dict) and "module" in c:
            need(mset, c["module"], f"Catégorie « {c.get('id')} »", "module")
    for f in fiche_by_id.values():
        where = f"Fiche « {f['id']} »"
        need(cset, f.get("cat"), where, "catégorie")
        for l in f.get("liens") or []:
            need(fset, l, where, "fiche liée")
        for ref in f.get("refs") or []:
            if isinstance(ref, dict):
                need(sset, ref.get("doc"), where, "source")
        for p in f.get("pv") or []:
            need(pset, p, where, "point à vérifier")
        for b in (f.get("essentiel") or []) + (f.get("detail") or []):
            if isinstance(b, dict):
                for t in block_texts(b):
                    check_links(t, where)
    for p in parcours:
        if isinstance(p, dict):
            where = f"Parcours « {p.get('titre')} »"
            if "module" in p:
                need(mset, p["module"], where, "module")
            for i in p.get("fiches") or []:
                need(fset, i, where, "fiche")
    for b in boucle:
        if isinstance(b, dict):
            check_links(b.get("texte"), "Boucle de jeu")
            for i in b.get("fiches") or []:
                need(fset, i, "Boucle de jeu", "fiche")
    for l in g.get("lexique") or []:
        if isinstance(l, dict):
            where = f"Lexique « {l.get('terme')} »"
            check_links(l.get("def"), where)
            for i in l.get("fiches") or []:
                need(fset, i, where, "fiche")
    for p in pv_list:
        if isinstance(p, dict):
            where = f"Point à vérifier « {p.get('titre', p.get('sujet'))} »"
            for i in p.get("fiches") or []:
                need(fset, i, where, "fiche")
            for i in p.get("sources") or []:
                need(sset, i, where, "source")
    # v2
    intro = jeu.get("introduction")
    if isinstance(intro, dict):
        for field in ("titre", "objectif", "principe"):
            check_links(intro.get(field), "Introduction")
        if isinstance(intro.get("fiche"), str):
            need(fset, intro["fiche"], "Introduction", "fiche")
        example = intro.get("exemple")
        if isinstance(example, dict):
            steps = example.get("etapes")
            for value in [example.get("titre"), example.get("texte"), *(steps if isinstance(steps, list) else [])]:
                check_links(value, "Introduction")
            if isinstance(example.get("fiche"), str):
                need(fset, example["fiche"], "Introduction", "fiche")
        decision = intro.get("decision")
        if isinstance(decision, dict):
            check_links(decision.get("question"), "Introduction")
            if isinstance(decision.get("fiche"), str):
                need(fset, decision["fiche"], "Introduction", "fiche")
            choices = decision.get("choix")
            for choice in choices if isinstance(choices, list) else []:
                if isinstance(choice, dict):
                    check_links(choice.get("texte"), "Introduction")
                    check_links(choice.get("explication"), "Introduction")
    if isinstance(jeu.get("mecaniqueSignature"), str):
        need(fset, jeu["mecaniqueSignature"], "Mécanique signature", "fiche")
    for pair in jeu.get("aNePasConfondre") or []:
        if isinstance(pair, dict):
            where = f"À ne pas confondre « {pair.get('notionA')} / {pair.get('notionB')} »"
            for f in ("notionA", "notionB", "explication"):
                check_links(pair.get(f), where)
    bd = jeu.get("bienDemarrer")
    if isinstance(bd, dict):
        texts = [t for f in ("sourcesPV", "premiersTours", "lireAdversaires") for t in (bd.get(f) or [])]
        texts.append(bd.get("piegeDebutant"))
        for t in texts:
            check_links(t, "Bien démarrer")
    if isinstance(jeu.get("modesDisponibles"), list):
        known = set(jeu["modesDisponibles"])
        for where, m in used["modes"]:
            if m not in known:
                r.error(where, f"mode « {m} » absent de jeu.modesDisponibles")
    elif used["modes"]:
        r.conseil("jeu.modesDisponibles", "des fiches ou blocs citent des modes : liste-les dans jeu.modesDisponibles")

    # premierePartie (facultatif) : la première partie que recommandent les documents
    if "premierePartie" in g:
        pp = check_obj(r, "premierePartie", g["premierePartie"])
        if pp is not None:
            where = "Première partie"
            check_text(r, "premierePartie.titre", pp.get("titre"))
            if "intro" in pp and check_string(r, "premierePartie.intro", pp["intro"]):
                check_links(pp["intro"], where)
            for k, t in enumerate(check_list(r, "premierePartie.horsPerimetre", pp.get("horsPerimetre"))):
                if check_text(r, f"premierePartie.horsPerimetre[{k}]", t):
                    check_links(t, where)
            check_list(r, "premierePartie.refs", pp.get("refs"), min_len=1, required=True)
            for d in check_refs(r, "premierePartie", pp.get("refs")):
                need(sset, d, where, "source")
            etape_ids = []
            for k, e in enumerate(check_list(r, "premierePartie.etapes", pp.get("etapes"), min_len=1, required=True)):
                e = check_obj(r, f"premierePartie.etapes[{k}]", e)
                if e is None:
                    continue
                at = f"{where}, étape « {e.get('id')} »"
                if check_id(r, f"premierePartie.etapes[{k}].id", e.get("id")):
                    etape_ids.append(e["id"])
                if e.get("type") not in PREMIERE_PARTIE_TYPES:
                    r.error(f"premierePartie.etapes[{k}].type", f"« {e.get('type')} » inconnu ; attendu : {', '.join(PREMIERE_PARTIE_TYPES)}")
                check_text(r, f"premierePartie.etapes[{k}].titre", e.get("titre"))
                if "consigne" in e and check_string(r, f"premierePartie.etapes[{k}].consigne", e["consigne"]):
                    check_links(e["consigne"], at)
                ids = check_id_list(r, f"premierePartie.etapes[{k}].fiches", e.get("fiches"))
                for i in ids:
                    need(fset, i, at, "fiche")
                if e.get("type") == "apprendre" and not ids:
                    r.error(at, "une étape « apprendre » a besoin d'au moins une fiche")
                if "refs" in e:
                    for d in check_refs(r, f"premierePartie.etapes[{k}]", e["refs"]):
                        need(sset, d, at, "source")
                else:
                    r.conseil(at, "cite les pages d'où vient l'étape (« refs »)")
            unique("Étape de première partie", etape_ids)

    # ─── Conseils de rangement (SKILL.md) ───
    if modules and "base" not in mset:
        r.conseil("modules", "le module du jeu de base s'appelle \"base\"")
    titles = Counter(f.get("titre") for f in fiche_by_id.values() if isinstance(f.get("titre"), str))
    for t, n in titles.items():
        if n > 1:
            r.conseil("", f"titre de fiche en double « {t} » : chaque titre se comprend hors contexte")
    seen_in = {}
    for p in parcours:
        if isinstance(p, dict):
            for i in p.get("fiches") or []:
                if i in seen_in:
                    r.conseil(f"Parcours « {p.get('titre')} »", f"la fiche « {i} » est déjà dans « {seen_in[i]} » : une seule section par fiche")
                seen_in.setdefault(i, p.get("titre"))
    by_cat = {}
    for f in fiche_by_id.values():
        by_cat.setdefault(f.get("cat"), []).append(f)
    for cid, c in cat_info.items():
        if c.get("profils"):
            for f in by_cat.get(cid, [])[1:]:
                if not f.get("origine") and re.search(r"\bprofil\b", f.get("titre", ""), re.I):
                    r.conseil(f"Fiche « {f['id']} »", "un profil a une « origine » (« Jeu de base » compris)")
    module_fiches = Counter()
    module_camp = set()
    for cid, c in cat_info.items():
        mid = c.get("module", "base")
        module_fiches[mid] += len(by_cat.get(cid, []))
        if c.get("faction"):
            module_camp.add(mid)
    for mid in modules:
        if mid != "base" and module_fiches[mid] < 3 and mid not in module_camp:
            r.conseil(f"Module « {mid} »", "module de moins de 3 fiches sans camp : range ses fiches dans une catégorie du module \"options\"")
    sig = jeu.get("mecaniqueSignature")
    if isinstance(sig, str) and sig in fiche_by_id and fiche_by_id[sig].get("spoiler"):
        r.conseil("jeu.mecaniqueSignature", "la mécanique signature est une fiche « spoiler » : choisis une règle du jeu de base")
    if used["v2"] and version == "1":
        r.conseil("formatVersion", 'des champs v2 sont utilisés : passe à "formatVersion": "2"')
    if used["v3"] and version in ("1", "2"):
        r.conseil("formatVersion", 'des blocs v3 sont utilisés : passe à "formatVersion": "3"')
    used["fiches"] = fiche_by_id
    used["by_cat"] = by_cat
    return used


# ─── Échantillon de relecture ───────────────────────────────────────────

def sample(g: dict) -> list[dict]:
    """~10 % des fiches (8 à 20, au moins une par catégorie), en priorité
    celles à chiffres, à tableau ou à point à vérifier. Déterministe."""
    fiches = [f for f in g.get("fiches") or [] if isinstance(f, dict) and isinstance(f.get("id"), str)]
    pv_fiches = set()
    for p in g.get("pointsAVerifier") or []:
        if isinstance(p, dict):
            pv_fiches.update(p.get("fiches") or [])

    def weight(f):
        blocks = (f.get("essentiel") or []) + (f.get("detail") or [])
        text = " ".join(t for b in blocks if isinstance(b, dict) for t in block_texts(b))
        w = len(re.findall(r"\d", text))
        w += 10 * sum(1 for b in blocks if isinstance(b, dict) and b.get("t") in ("table", "iconographie", "arbre"))
        w += 15 * (bool(f.get("pv")) or f["id"] in pv_fiches)
        return w

    target = max(8, min(20, round(len(fiches) * 0.10)))
    target = min(target, len(fiches))
    chosen, seen_cats = [], set()
    ranked = sorted(fiches, key=lambda f: (-weight(f), f["id"]))
    for f in ranked:  # au moins une par catégorie
        if f.get("cat") not in seen_cats:
            chosen.append(f)
            seen_cats.add(f.get("cat"))
    for f in ranked:
        if len(chosen) >= max(target, len(seen_cats)):
            break
        if f not in chosen:
            chosen.append(f)
    return chosen


# ─── Comparaison avec les sources texte ─────────────────────────────────

def fold(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def guide_text(g: dict) -> str:
    parts = []

    def walk(v):
        if isinstance(v, str):
            parts.append(v)
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, dict):
            for x in v.values():
                walk(x)

    walk(g)
    return fold(" ".join(parts))


def compare_sources(g: dict, paths: list[str]) -> list[str]:
    text = guide_text(g)
    found_numbers = set(re.findall(r"\b\d+\b", text))
    out = []
    for path in paths:
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                src = fh.read()
        except OSError as e:
            out.append(f"{path} : illisible ({e})")
            continue
        numbers = Counter(n for n in re.findall(r"\b\d+\b", src) if len(n) <= 3)
        missing_n = sorted((n for n, c in numbers.items() if n not in found_numbers and c >= 2), key=int)
        terms = Counter(re.findall(r"\b[A-ZÉÈÀÂÎÔÛÇ][a-zéèêëàâîïôûùç]{3,}(?:\s[A-ZÉÈÀÂÎÔÛÇ][a-zéèêëàâîïôûùç]{3,})?\b", src))
        missing_t = sorted(t for t, c in terms.items() if c >= 3 and fold(t) not in text)
        if missing_n:
            out.append(f"{path} : nombres du livret absents du guide (vus 2 fois ou plus) : {', '.join(missing_n[:40])}")
        if missing_t:
            out.append(f"{path} : termes du livret absents du guide (vus 3 fois ou plus) : {', '.join(missing_t[:60])}")
    return out


# ─── Entrée ─────────────────────────────────────────────────────────────

def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Vérifie un guide des règles Mon Petit Grenier (formatVersion 1 ou 2).")
    ap.add_argument("guide", help="le fichier JSON du guide")
    ap.add_argument("--source", action="append", default=[], help="livret en texte, pour repérer les oublis (répétable)")
    ap.add_argument("--echantillon", action="store_true", help="donne les fiches à faire relire par un second regard")
    args = ap.parse_args(argv)

    try:
        with open(args.guide, encoding="utf-8") as fh:
            raw = fh.read()
    except (OSError, UnicodeDecodeError) as e:
        print(f"ERREUR : fichier illisible en UTF-8 ({e})")
        return 2
    if raw.startswith("﻿"):
        print("CONSEIL : le fichier commence par un BOM UTF-8 ; enregistre-le sans BOM.")
        raw = raw[1:]
    try:
        guide = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"ERREUR : JSON invalide, ligne {e.lineno} colonne {e.colno} : {e.msg}")
        return 2
    if "�" in raw or re.search(r"[A-Za-z]\?[a-z]", raw.replace("?\"", "")):
        if "�" in raw:
            print("CONSEIL : caractère de remplacement (�) trouvé : un accent a été perdu à l'enregistrement.")

    if args.echantillon:
        chosen = sample(guide if isinstance(guide, dict) else {})
        print(f"Échantillon de relecture : {len(chosen)} fiche(s)")
        for f in chosen:
            refs = "; ".join(
                f"{r.get('doc')} — {r.get('section')}" + (f" p. {', '.join(map(str, r['pages']))}" if r.get("pages") else "")
                for r in f.get("refs") or [] if isinstance(r, dict)
            )
            print(f"- {f['id']} ({f.get('cat')}) : {f.get('titre')}" + (f"  [{refs}]" if refs else ""))
        return 0

    report = Report()
    check_guide(guide, report)
    version = guide.get("formatVersion") if isinstance(guide, dict) else None
    print(f"Guide : {args.guide} (formatVersion {version or 'non précisée'})")
    for e in report.errors:
        print(f"ERREUR : {e}")
    for c in report.advice:
        print(f"CONSEIL : {c}")
    for line in compare_sources(guide, args.source) if args.source and isinstance(guide, dict) else []:
        print(f"SOURCE : {line}")
    print(f"{len(report.errors)} erreur(s) bloquante(s), {len(report.advice)} conseil(s).")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())

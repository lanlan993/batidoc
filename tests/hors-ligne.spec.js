// Tests sans Internet : la bibliothèque Supabase est servie depuis node_modules
// et la base de données est coupée, comme pour un visiteur non connecté.
const { test, expect } = require('@playwright/test');
const path = require('path');
const SUPABASE_JS = path.join(__dirname, '..', 'node_modules/@supabase/supabase-js/dist/umd/supabase.js');

let erreurs;
test.beforeEach(async ({ page }) => {
  erreurs = [];
  // « Plus de détails » de la carte Tâches ouvert (les tests remplissent ces champs)
  await page.addInitScript(() => { try { localStorage.setItem('bd_plus', '1'); localStorage.setItem('bd_reg', '1'); localStorage.setItem('bd_dlo', 'tous'); } catch (e) {} });
  page.on('pageerror', e => erreurs.push(e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js/, r => r.fulfill({ path: SUPABASE_JS, contentType: 'text/javascript' }));
  await page.route(/supabase\.co|recherche-entreprises|fonts\.(googleapis|gstatic)/, r => r.abort());
});
test.afterEach(() => expect(erreurs, 'erreurs JavaScript').toEqual([]));

// Le site vérifie la connexion juste après le chargement et remet alors E (entreprise) à null : attendre cette étape avant de simuler un compte.
const pret = page => page.evaluate(() => new Promise(ok => { SB.auth.onAuthStateChange(() => ok()); }));

test('l’accueil s’affiche et tous les fichiers se chargent', async ({ page }) => {
  const manquants = [];
  page.on('response', r => { if (r.url().startsWith('http://localhost') && r.status() >= 400) manquants.push(r.url()); });
  await page.goto('/');
  await expect(page.locator('#v-accueil')).toBeVisible();
  await expect(page.locator('#acc_pub h1')).toContainText('Devis, factures et marchés');
  await expect(page.locator('#acc_band')).toBeHidden();
  await expect(page.locator('.plans .plan')).toHaveCount(3);
  await expect(page.locator('.prob > div')).toHaveCount(9);
  await expect(page.locator('.prob')).toContainText('Le devis signé en ligne');
  await expect(page.locator('.prob')).toContainText('Vos chiffres et votre comptable');
  await expect(page.locator('.prob .gr')).toHaveText(['Vos devis','Vos factures et votre argent','Vos futurs chantiers']);
  await expect(page.locator('.prob > div > .pb')).toHaveCount(9);
  await expect(page.locator('.prob > div > .rep .ic')).toHaveCount(9);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#h_part')).toHaveAttribute('href', '#particulier');
  await expect(page.locator('.faq')).toBeHidden();
  expect(manquants).toEqual([]);
});

test('la FAQ a sa propre page, ouverte par l’onglet du menu', async ({ page }) => {
  await page.goto('/');
  await page.click('#n_f');
  await expect(page).toHaveURL(/#faq$/);
  await expect(page.locator('#v-faq')).toBeVisible();
  await expect(page.locator('#v-accueil')).toBeHidden();
  await expect(page.locator('#n_f')).toHaveClass(/on/);
  await expect(page.locator('#v-faq .faq details')).toHaveCount(12);
  await page.locator('#v-faq summary').first().click();
  await expect(page.locator('#v-faq details').first()).toContainText('Devis et factures conformes');
});

test('catalogue rangé en 4 lots, corps de métier par lot, recherche dans tous les lots', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => ({ n: C.length, lots: LOTS.map(l => l[0]), autres: C.filter(c => lotDe(c[0]) == 'Autres').length, metiersMarches: cats.length - 1 }));
  expect(r.n).toBeGreaterThan(350);
  expect(r.lots).toEqual(['Gros œuvre', 'Second œuvre', 'Travaux publics', 'Espaces verts']);
  expect(r.autres).toBe(0);
  expect(r.metiersMarches).toBe(18);
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  const lots = page.locator('#lots .lot');
  await expect(lots).toHaveCount(4);
  await lots.filter({ hasText: 'Espaces verts' }).click();
  await expect(page.locator('#lots .lot.on')).toContainText('Espaces verts');
  await expect(page.locator('#chips .chip').first()).toHaveText('Tout le lot');
  await expect(page.locator('#chips')).toContainText('Plantations');
  await expect(page.locator('#chips')).not.toContainText('Plomberie');
  await expect(page.locator('#cat .cat-g').first()).toBeVisible();
  await page.locator('#chips .chip', { hasText: 'Plantations' }).click();
  await expect(page.locator('#cat .cat-g')).toHaveCount(0);
  await expect(page.locator('#cat .item').first()).toContainText('Plantations');
  await page.fill('#q', 'split');
  await expect(page.locator('#lots')).toBeHidden();
  await expect(page.locator('#cat_r')).toContainText('dans tous les lots');
  await expect(page.locator('#cat .cat-g').first()).toContainText('Second œuvre · Climatisation');
  await page.fill('#q', '');
  await expect(page.locator('#lots .lot.on')).toContainText('Espaces verts');
  expect(await page.evaluate(() => localStorage.getItem('bd_lot'))).toBe('Espaces verts');
});

test('calcul d’un devis : remise, TVA et acompte', async ({ page }) => {
  await page.goto('/');
  const k = await page.evaluate(() => {
    L = [{ l: 'Carrelage', u: 'm²', p: 100, q: 2 }];
    $('rem').value = '10'; $('tva').value = '8.5'; $('aco').value = '30';
    const r = calc(); return { ht: r.ht, tva: r.tv, ttc: r.ttc, acompte: r.a };
  });
  expect(k.ht).toBeCloseTo(180, 2);
  expect(k.tva).toBeCloseTo(15.3, 2);
  expect(k.ttc).toBeCloseTo(195.3, 2);
  expect(k.acompte).toBeCloseTo(58.59, 2);
});

test('devis par parties : titres, sous-totaux, récapitulatif, déplacement, Factur-X', async ({ page }) => {
  await page.goto('/'); await pret(page);
  await page.waitForLoadState('networkidle'); // démarrage terminé (sinon l'affichage de l'accueil peut repasser par-dessus)
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  await expect(page.locator('#part')).toBeVisible();
  await page.click('#part'); await page.fill('[data-n="0"]', 'Maçonnerie');
  await page.click('#free'); await page.fill('[data-p="1"]', '1000');
  await page.click('#free'); await page.fill('[data-p="2"]', '200');
  await page.click('#part'); await page.fill('[data-n="3"]', 'Électricité');
  await page.click('#free'); await page.locator('.chp-p', { hasText: '2. Électricité' }).click(); await page.fill('[data-p="4"]', '300');
  await expect(page.locator('#lines .line.part')).toHaveCount(2);
  await expect(page.locator('#lt0')).toHaveText(/Sous-total : 1\s200,00/);
  await expect(page.locator('#lt3')).toHaveText(/Sous-total : 300,00/);
  await expect(page.locator('#ht')).toHaveText(/1\s500,00/);
  const sh = page.locator('#sheet');
  await expect(sh.locator('tr.ptl')).toHaveText(['1. Maçonnerie', '2. Électricité']);
  await expect(sh.locator('tr.sst').first()).toHaveText(/Sous-total Maçonnerie\s*1\s200,00/);
  await expect(sh.locator('table.rcp')).toContainText('Récapitulatif');
  await expect(sh.locator('table.rcp')).toContainText(/2\. Électricité\s*300,00/);
  // Déplacer la ligne à 200 € dans la partie Électricité
  await page.click('[data-dn="2"]');
  await expect(page.locator('#lt0')).toHaveText(/Sous-total : 1\s000,00/);
  await expect(page.locator('#lt2')).toHaveText(/Sous-total : 500,00/);
  await page.click('[data-up="3"]');
  await expect(page.locator('#lt0')).toHaveText(/Sous-total : 1\s200,00/);
  // Supprimer une partie : ses lignes restent
  await page.click('#lines [data-d="3"]');
  await expect(page.locator('#lines .line.part')).toHaveCount(1);
  await expect(page.locator('#lt0')).toHaveText(/Sous-total : 1\s500,00/);
  await expect(sh.locator('table.rcp')).toHaveCount(0);
  // Factur-X : pas de ligne pour le titre, le nom de la partie devant la désignation
  const x = await page.evaluate(() => { E = { nom: 'BTP', siret: '12345678900012', adresse: '1 rue A, 97200 Fort-de-France', tva_intra: 'FR32123456789' };
    return fxDonnees({ type: 'facture', numero: 'F-2026-009', statut: 'envoye', date_emission: '2026-12-19', territoire: 'martinique', taux_tva: 8.5, remise_pct: 0, acompte_pct: 0, nature_operation: 'services', delai_paiement: 0, clients: { nom: 'Client' }, chantiers: null,
      lignes_document: [{ position: 0, designation: 'Maçonnerie', unite: '', quantite: 0, prix_unitaire: 0, titre: true }, { position: 1, designation: 'Dalle', unite: 'm²', quantite: 2, prix_unitaire: 50 }] }).xml });
  expect(x).toContain('<ram:Name>Maçonnerie — Dalle</ram:Name>');
  expect(x).toContain('<ram:LineID>1</ram:LineID>');
  expect(x).not.toContain('<ram:LineID>2</ram:LineID>');
  expect(x).toContain('<ram:TaxBasisTotalAmount>100.00</ram:TaxBasisTotalAmount>');
});

test('rentabilité : calcul de la marge d’un chantier (acomptes, avoirs, brouillons, devis refusés)', async ({ page }) => {
  await page.goto('/');
  const b = await page.evaluate(() => bilanChantier([
    { type: 'devis', statut: 'refuse', total_ht: 9000 }, { type: 'devis', statut: 'accepte', total_ht: 4000 }, { type: 'devis', statut: 'envoye', total_ht: 3000 },
    { type: 'facture', statut: 'envoye', total_ht: 1000, total_ttc: 1085 }, // acompte
    { type: 'facture', statut: 'paye', total_ht: 4000, total_ttc: 4340, acompte_deduit: 1085 }, // solde : acompte déduit
    { type: 'facture', statut: 'brouillon', total_ht: 777, total_ttc: 777 }, { type: 'avoir', statut: 'envoye', total_ht: 200, total_ttc: 217 }],
    [{ categorie: 'materiaux', montant_ht: 1500 }, { categorie: 'main_oeuvre', montant_ht: 500 }]));
  expect(b).toMatchObject({ prevu: 4000, fact: 3800, dep: 2000, marge: 1800, reelle: true });
  expect(b.parCat).toEqual({ materiaux: 1500, main_oeuvre: 500 });
  const p = await page.evaluate(() => bilanChantier([{ type: 'devis', statut: 'envoye', total_ht: 3000 }], [{ categorie: 'autre', montant_ht: 3500 }]));
  expect(p).toMatchObject({ prevu: 3000, fact: 0, marge: -500, reelle: false });
  await expect(page.locator('#es_tabs [data-es="cha"]')).toHaveText('Synthèse');
  await expect(page.locator('#es_tabs [data-es="cha"]')).toHaveAttribute('aria-label', 'Synthèse des opérations');
});

test('export comptable : périodes, CSV pour Excel (point-virgule, virgule, formules neutralisées), totaux sans doublon', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => {
    const ref = new Date(2026, 1, 14); // 14 février 2026
    const per = ['mois', 'mois_p', 'trim', 'trim_p', 'an', 'an_p'].map(k => periodeExport(k, ref));
    const c = csv([['Nom', 'Montant'], ['=HYPERLINK("x")', 1234.5], ['Dupont; "Le Bâtisseur"', -20], ['-3 m²', 0]]);
    const ds = [
      { id: 'a', type: 'facture', type_facture: 'acompte', numero: 'F-1', date_emission: '2026-02-01', total_ht: 1000, total_tva: 85, total_ttc: 1085, taux_tva: 8.5, clients: { nom: 'C', siren: '123456789' } },
      { id: 'b', type: 'facture', type_facture: 'solde', numero: 'F-2', date_emission: '2026-02-10', total_ht: 4000, total_tva: 340, total_ttc: 4340, taux_tva: 8.5, acompte_deduit: 1085 },
      { id: 'c', type: 'avoir', numero: 'A-1', date_emission: '2026-02-11', total_ht: 100, total_tva: 8.5, total_ttc: 108.5, taux_tva: 8.5, origine: { numero: 'F-2' } },
      { id: 'd', type: 'facture', type_facture: 'normale', numero: 'F-3', date_emission: '2026-02-12', total_ht: 500, total_tva: 0, total_ttc: 500, taux_tva: 0, autoliquidation: true }];
    const k = resumeExport(ds, [{ montant: 100 }, { montant: 250.5 }]);
    const v = lignesVentes(ds, { b: { retenue: 0, net: 3255, paye: 0, reste: 3255, echeance: '2026-03-12' } });
    return { per, c, k, v };
  });
  expect(r.per).toEqual([['2026-02-01', '2026-02-28'], ['2026-01-01', '2026-01-31'], ['2026-01-01', '2026-03-31'], ['2025-10-01', '2025-12-31'], ['2026-01-01', '2026-12-31'], ['2025-01-01', '2025-12-31']]);
  expect(r.c).toBe('\ufeffNom;Montant\r\n"\'=HYPERLINK(""x"")";1234,50\r\n"Dupont; ""Le Bâtisseur""";-20,00\r\n\'-3 m²;0,00\r\n');
  expect(r.k).toMatchObject({ nf: 3, na: 1, ht: 4400, tva: 331.5, ttc: 4731.5, enc: 350.5 });
  expect(r.k.taux).toEqual({ '8.5': { ht: 3900, tva: 331.5 }, autoliquidation: { ht: 500, tva: 0 } });
  expect(r.v[2].slice(0, 3)).toEqual(['10/02/2026', 'F-2', 'Facture de solde']);
  expect(r.v[2].slice(13, 20)).toEqual([1000, 85, 0, 3255, 0, 3255, '12/03/2026']);
  expect(r.v[3].slice(2, 12)).toEqual(['Avoir', '', '', '', '', 'F-2', -100, 8.5, -8.5, -108.5]);
});

test('TVA par défaut selon le territoire', async ({ page }) => {
  await page.goto('/');
  const t = await page.evaluate(() => [0, 1, 2, 3].map(i => { $('terr').selectedIndex = i; $('terr').onchange(); return $('terr').options[i].text + ' ' + $('tva').value; }));
  expect(t).toEqual(['Martinique 8.5', 'Guadeloupe 8.5', 'Guyane 0', 'Saint-Martin 0']);
});

test('les pages réservées demandent de se connecter', async ({ page }) => {
  for (const h of ['#espace', '#marches', '#dossier', '#annonces']) {
    await page.goto('/' + h);
    await expect(page.locator('#v-connexion'), h).toBeVisible();
    await expect(page.locator('#v-accueil'), h).toBeHidden();
  }
});

test('« Publier une annonce gratuite » ouvre l’inscription particulier', async ({ page }) => {
  await page.goto('/');
  await page.click('#h_part');
  await expect(page.locator('#c_who .on')).toHaveText('Un particulier');
  await expect(page.locator('#c_nl')).toContainText('Votre prénom et nom');
  await page.click('#c_who [data-w="e"]');
  await expect(page.locator('#c_nl')).toContainText('Nom de l’entreprise');
});

test('écran de connexion : deux onglets, « Se connecter » et « Créer un compte »', async ({ page }) => {
  await page.goto('/#connexion');
  await expect(page.locator('#c_h')).toHaveText('Bon retour sur Kazdom');
  await expect(page.locator('#c_in')).toBeVisible();
  for (const id of ['#c_up', '#c_nom', '#c_cgu', '#c_g']) await expect(page.locator(id), id).toBeHidden();
  await page.click('#c_sw a');
  await expect(page).toHaveURL(/#inscription$/);
  await expect(page.locator('#c_h')).toHaveText('Créer votre compte');
  await expect(page.locator('#c_mode .on')).toHaveText('Créer un compte');
  for (const id of ['#c_up', '#c_nom', '#c_cgu', '#c_who']) await expect(page.locator(id), id).toBeVisible();
  await expect(page.locator('#c_in')).toBeHidden();
  await expect(page.locator('#c_pw')).toHaveAttribute('autocomplete', 'new-password');
  await page.click('#c_mode [data-m="in"]');
  await expect(page.locator('#c_in')).toBeVisible();
  await expect(page.locator('#c_nom')).toBeHidden();
  // Le bouton « Essayer gratuitement » de l'accueil ouvre directement la création de compte
  await page.goto('/');
  await page.click('#h_cta');
  await expect(page.locator('#c_up')).toBeVisible();
});

test('le menu tient sur un petit téléphone, connecté ou non', async ({ page }) => {
  for (const w of [320, 360, 390, 414, 440, 480, 520, 560, 600, 700]) {
    await page.setViewportSize({ width: w, height: 700 });
    await page.goto('/');
    await page.evaluate(() => { $('out').hidden = false; $('n_m').hidden = false; });
    const d = await page.evaluate(() => { const n = document.querySelector('nav'); return n.scrollWidth - n.clientWidth; });
    expect(d, 'débordement à ' + w + ' px').toBeLessThanOrEqual(0);
    const pg = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(pg, 'page plus large que l’écran à ' + w + ' px').toBeLessThanOrEqual(0);
  }
});

test('le texte saisi est neutralisé avant affichage', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => esc('<img src=x onerror="alert(1)">'))).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

test('retour d’un paiement annulé : message affiché, adresse nettoyée', async ({ page }) => {
  await page.goto('/?paiement=annule#accueil');
  await expect(page.locator('#d_m')).toContainText('Paiement annulé');
  await expect(page).toHaveURL(/\/#accueil$/);
});

test('Plus de détails : objet, durée en jours / mois / années, déchets repliés, N° et nature cachés sur un devis', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); $('plus').open = true; });
  await page.click('#nw');
  // N° et nature de l'opération cachés sur un devis
  await expect(page.locator('#num')).toBeHidden();
  await expect(page.locator('#nat')).toBeHidden();
  // Objet du devis : dans « Tâches » et sur le document
  await expect(page.locator('#obj_l')).toHaveText('Objet du devis');
  await page.fill('#obj', 'Construction de 80 logements');
  await expect(page.locator('#sheet .objet')).toHaveText('Objet : Construction de 80 logements');
  // Durée seulement (pas de date de début sur un devis) : nombre + jours / semaines / mois / ans
  await expect(page.locator('#trav')).toBeHidden();
  await expect(page.locator('#trav_l')).toHaveText('Durée des travaux');
  await page.fill('#trav_n', '2'); await page.selectOption('#trav_u', 'm');
  await expect(page.locator('#trav')).toHaveValue('durée 2 mois');
  await page.selectOption('#trav_u', 'a');
  await expect(page.locator('#trav')).toHaveValue('durée 2 ans');
  await page.fill('#trav_n', '1'); await page.selectOption('#trav_u', 'j');
  await expect(page.locator('#sheet')).toContainText('Travaux : durée 1 jour.');
  // Relu depuis un document enregistré
  await page.evaluate(() => { $('trav').value = 'durée 3 semaines'; tot(); });
  expect(await page.evaluate(() => [$('trav_n').value, $('trav_u').value])).toEqual(['3', 's']);
  // Ancien texte libre : gardé et modifiable
  await page.evaluate(() => { $('trav').value = 'début le 06/01/2027, durée 2 mois'; tot(); });
  await expect(page.locator('#trav')).toBeVisible();
  // Déchets : repliés derrière un bouton, ouverts au toucher ou s'ils sont remplis
  await page.click('#nw');
  await expect(page.locator('#obj')).toHaveValue('');
  await expect(page.locator('#dch_q')).toBeHidden();
  await page.click('#dch_o');
  await expect(page.locator('#dch_q')).toBeVisible(); await expect(page.locator('#dch_o')).toHaveText('▴ Replier');
  // Replier : par le bouton du haut ou celui du bas
  await page.click('#dch_x');
  await expect(page.locator('#dch_q')).toBeHidden(); await expect(page.locator('#dch_o')).toHaveText('♻️ Remplir ▾');
  await page.click('#dch_o'); await page.click('#dch_o');
  await expect(page.locator('#dch_q')).toBeHidden();
  // « Pas de déchets » se coche sans rien déplier
  await expect(page.locator('#dch_sans')).toBeVisible();
  await page.check('#dch_sans');
  await expect(page.locator('#dch_o')).toBeHidden();
  await expect(page.locator('#sheet')).toContainText('ne génèrent pas de déchets');
  await page.uncheck('#dch_sans');
  await page.click('#nw');
  await expect(page.locator('#dch_q')).toBeHidden();
  await page.evaluate(() => { $('dch_q').value = '2 m³'; tot(); });
  await expect(page.locator('#dch_q')).toBeVisible();
  // Rempli puis replié à la main : reste replié
  await page.click('#dch_o');
  await page.evaluate(() => tot());
  await expect(page.locator('#dch_q')).toBeHidden();
  // Facture : date d'exécution en texte libre, nature de l'opération visible et expliquée, objet de la facture
  await page.evaluate(() => { $('type').value = 'Facture'; tot(); });
  await expect(page.locator('#trav')).toBeVisible(); await expect(page.locator('#trav_w')).toBeHidden();
  await expect(page.locator('#nat')).toBeVisible();
  await expect(page.locator('#nat_c')).toContainText('Mention obligatoire des factures électroniques');
  await expect(page.locator('#obj_l')).toHaveText('Objet de la facture');
});

test('mentions obligatoires : devis et facture, mentions manquantes signalées', async ({ page }) => {
  await page.goto('/');
  // Devis sans SIRET ni assurance : mentions manquantes signalées, pas imprimées
  const devis = await page.evaluate(() => {
    L = [{ l: 'Carrelage', u: 'm²', p: 100, q: 2 }];
    ['e_siret', 'e_adr', 'e_ass', 'e_zone'].forEach(i => $(i).value = '');
    $('type').value = 'Devis'; $('terr').selectedIndex = 0; $('tva').value = '8.5'; $('delai').value = '30'; $('val').value = '60'; tot();
    return { s: $('sheet').innerText, mq: $('mq').innerText, mqVisible: !$('mq').hidden };
  });
  expect(devis.s).toContain('Devis gratuit, valable 60 jours.');
  expect(devis.s).toContain('acompte de 30 % à la signature, solde à 30 jours après la facture');
  expect(devis.s).toContain('Bon pour accord');
  expect(devis.mqVisible).toBe(true);
  expect(devis.mq).toContain('SIRET');
  expect(devis.mq).toContain('assurance décennale');
  expect(devis.mq).toContain('déchets de chantier (quantité, tri, point de collecte, coût)');
  expect(devis.s).toContain('Déchets de chantier (art. L541-21-2-3 du Code de l’environnement) : quantité estimée —');
  // Déchets renseignés : point de collecte habituel de « Mon entreprise » repris, ligne ajoutée au devis
  const dech = await page.evaluate(() => {
    $('e_dech').value = 'Déchetterie pro Test, 97232 Le Lamentin, déchetterie professionnelle';
    $('dch_q').value = '2 m³'; $('dch_tri').value = 'gravats et bois séparés'; $('dch_cout').value = '150'; tot();
    $('dch_add').click(); document.querySelector('.chp [data-lot]').click(); tot();
    return { s: $('sheet').innerText.replace(/[\u00a0\u202f]/g, ' '), mq: $('mq').innerText, l: L[L.length - 1] };
  });
  expect(dech.s).toContain('quantité estimée 2 m³ ; tri prévu : gravats et bois séparés ; point(s) de collecte : Déchetterie pro Test, 97232 Le Lamentin, déchetterie professionnelle ; coût estimé de la gestion et de l’enlèvement : 150,00 € HT.');
  expect(dech.mq).not.toContain('déchets');
  expect(dech.l).toEqual({ l: 'Gestion, évacuation et traitement des déchets de chantier', u: 'forfait', p: 150, q: 1 });
  const sans = await page.evaluate(() => { $('dch_sans').checked = true; tot(); return { s: $('sheet').innerText, f: $('dech_f').hidden }; });
  expect(sans.s).toContain('Ces travaux ne génèrent pas de déchets de chantier.');
  expect(sans.f).toBe(true);
  // Facture en Guyane, fiche complète : échéance, pénalités, 40 €, TVA non applicable art. 294
  const fac = await page.evaluate(() => {
    $('e_siret').value = '12345678900011'; $('e_adr').value = '1 rue A, 97300 Cayenne'; $('e_ass').value = 'Assureur X, contrat 42'; $('e_zone').value = 'Guyane';
    $('e_forme').value = 'SARL au capital de 5 000 €'; $('e_rcs').value = 'RCS Cayenne 123 456 789';
    $('type').value = 'Facture'; $('terr').selectedIndex = 2; $('tva').value = '0'; $('delai').value = '0';
    $('cadr').value = '2 avenue B, 97300 Cayenne'; $('trav').value = 'du 2 au 6 décembre 2026'; tot();
    return { s: $('sheet').innerText, mqVisible: !$('mq').hidden, val: $('val_c').hidden, lab: $('trav_l').innerText };
  });
  expect(fac.s).toContain('TVA non applicable, article 294 du Code général des impôts.');
  expect(fac.s).toContain('Échéance : à réception');
  expect(fac.s).toContain('Paiement à réception de la facture. Pas d’escompte pour paiement anticipé.');
  expect(fac.s).toContain('indemnité forfaitaire de 40 €');
  expect(fac.s).toContain('trois fois le taux d’intérêt légal');
  expect(fac.s).toContain('Assurance décennale : Assureur X, contrat 42, zone couverte : Guyane.');
  expect(fac.s).toContain('SARL au capital de 5 000 €');
  expect(fac.s).toContain('RCS Cayenne 123 456 789');
  expect(fac.s).toContain('2 avenue B, 97300 Cayenne');
  expect(fac.s).toContain('Date d’exécution des travaux : du 2 au 6 décembre 2026.');
  expect(fac.s).not.toContain('Bon pour accord');
  expect(fac.mqVisible).toBe(false);
  expect(fac.val).toBe(true);
  expect(fac.lab).toBe('Date d’exécution des travaux');
  expect(fac.s).not.toContain('Déchets de chantier');
  // Facture électronique : nouvelles mentions (nature de l'opération, SIREN du client, TVA sur les débits)
  expect(fac.s).toContain('Nature de l’opération : prestation de services.');
  expect(fac.s).toContain('Lieu des travaux');
  const fe = await page.evaluate(() => {
    $('terr').selectedIndex = 0; $('tva').value = '8.5'; $('alq').checked = false;
    $('csiren').value = '123 456 789 00012'; $('nat').value = 'mixte'; $('e_tvad').checked = true; tot();
    const a = { s: $('sheet').innerText, mq: $('mq').innerText };
    $('csiren').value = '12345'; tot();
    return { ...a, mq2: $('mq').innerText };
  });
  expect(fe.s).toContain('SIREN 123456789');
  expect(fe.s).toContain('Nature de l’opération : livraison de biens et prestation de services.');
  expect(fe.s).toContain('Option pour le paiement de la taxe d’après les débits.');
  expect(fe.mq).not.toContain('SIREN du client');
  expect(fe.mq2).toContain('SIREN du client (9 chiffres)');
  expect(await page.evaluate(() => $('dech_c').hidden)).toBe(true);
});

test('boutons PDF, e-mail et WhatsApp visibles sur ordinateur comme sur téléphone', async ({ page }) => {
  for (const [w, libelle] of [[1280, 'Télécharger le PDF'], [390, 'PDF']]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/');
    // Le démarrage de la page peut réafficher l'accueil : on recommence jusqu'à stabilité
    await expect(async () => {
      await page.evaluate(() => { $('v-accueil').hidden = true; $('v-espace').hidden = false; ongletEspace('docs'); $('dv').hidden = false; $('dv_p').hidden = false; });
      for (const b of ['#dv_pdf', '#dv_mail', '#dv_wa']) await expect(page.locator(b), b + ' à ' + w + ' px').toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
    expect(await page.locator('#dv_pdf').innerText()).toBe(libelle);
  }
});

test('pages légales, liens du pied de page et case d’acceptation à l’inscription', async ({ page }) => {
  await page.goto('/');
  for (const h of ['mentions', 'confidentialite', 'conditions']) await expect(page.locator(`footer a[href="legal.html#${h}"]`)).toHaveCount(1);
  await page.goto('/#inscription');
  await page.fill('#c_nom', 'Entreprise Sans Case'); await page.fill('#c_mail', 'x@example.com'); await page.fill('#c_pw', 'abcdefgh');
  await page.click('#c_up');
  await expect(page.locator('#v-connexion')).toContainText('Cochez la case');
  await expect(page.locator('footer .soc a[href="https://www.instagram.com/kazdom.fr/"]')).toHaveText('Instagram');
  await expect(page.locator('footer .soc a[href="https://www.facebook.com/profile.php?id=61598231846455"]')).toHaveText('Facebook');
  await page.goto('/legal.html');
  for (const h of ['#mentions', '#confidentialite', '#conditions']) await expect(page.locator(h + ' h1')).toBeVisible();
  await expect(page.locator('#confidentialite')).toContainText('Supprimer mon compte');
});

test('autoliquidation de la TVA (sous-traitance) : hors taxes, mention, seulement Martinique et Guadeloupe', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => {
    L = [{ l: 'Pose de carrelage', u: 'm²', p: 50, q: 10 }];
    $('type').value = 'Facture'; $('terr').selectedIndex = 0; $('tva').value = '8.5'; $('rem').value = '0'; $('aco').value = '0';
    $('alq').checked = true; tot();
    const k = calc();
    return { s: $('sheet').innerText.replace(/[\u00a0\u202f]/g, ' '), tv: k.tv, ttc: k.ttc, tl: $('tl').innerText, dis: $('tva').disabled };
  });
  expect(r.tv).toBe(0);
  expect(r.ttc).toBe(500);
  expect(r.s).toContain('Autoliquidation : TVA due par le preneur assujetti (article 283-2 nonies du Code général des impôts).');
  expect(r.s).toContain('Net à payer HT');
  expect(r.s).not.toContain('TVA non applicable');
  expect(r.tl).toBe('TVA autoliquidée');
  expect(r.dis).toBe(true);
  // En Guyane (TVA non applicable), la case n'est pas proposée et n'a pas d'effet
  const g = await page.evaluate(() => { $('terr').selectedIndex = 2; $('tva').value = '0'; tot(); return { c: $('al_c').hidden, s: $('sheet').innerText }; });
  expect(g.c).toBe(true);
  expect(g.s).not.toContain('Autoliquidation');
  expect(g.s).toContain('article 294');
});

test('facture électronique Factur-X : montants au centime, XML EN 16931, informations manquantes', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const r = await page.evaluate(() => {
    const k = montants([{ q: 12.5, p: 45.333 }, { q: 3, p: 0.335 }], 5, 8.5, 30);
    E = { nom: 'BTP Test', siret: '12345678900012', adresse: '10 avenue A, 97200 Fort-de-France', email: 'a@exemple.fr', tva_intra: '', tva_debits: false };
    const fac = { type: 'facture', numero: 'F-2026-001', statut: 'envoye', date_emission: '2026-12-19', territoire: 'martinique', taux_tva: 0, remise_pct: 0, acompte_pct: 0, autoliquidation: true, nature_operation: 'services', delai_paiement: 30,
      clients: { nom: 'Client <SA>', adresse: '1 rue B 97122 Baie-Mahault', siren: '' }, chantiers: { nom: 'Villa' }, lignes_document: [{ position: 0, designation: 'Carrelage', unite: 'm²', quantite: 10, prix_unitaire: 40 }] };
    const sansTva = fxDonnees(fac);
    E.tva_intra = 'FR32 123456789'; fac.clients.siren = '987654321';
    const ae = fxDonnees(fac).xml;
    const av = fxDonnees(Object.assign({}, fac, { type: 'avoir', numero: 'A-2026-001', territoire: 'guyane', autoliquidation: false, chantiers: null, origine: { numero: 'F-2026-001', date_emission: '2026-12-10' } })).xml;
    const br = fxDonnees(Object.assign({}, fac, { numero: 'BR-abc', date_emission: null }));
    return { k, sansTva, ae, av, br };
  });
  expect(r.k).toMatchObject({ s: 567.67, rem: 28.38, ht: 539.29, tv: 45.84, ttc: 585.13, a: 175.54 });
  expect(r.sansTva.manque.join(' ')).toContain('TVA intracommunautaire');
  expect(r.sansTva.manque.join(' ')).toContain('SIREN du client');
  expect(r.br.manque).toContain('émission de la facture');
  for (const x of ['<ram:ID>urn:cen.eu:en16931:2017</ram:ID>', '<ram:TypeCode>380</ram:TypeCode>', '<ram:CategoryCode>AE</ram:CategoryCode>', '<ram:ID schemeID="VA">FR32123456789</ram:ID>',
    '<ram:ID schemeID="0002">123456789</ram:ID>', '<ram:ID schemeID="0002">987654321</ram:ID>', 'unitCode="MTK"', 'Client &lt;SA&gt;', '<ram:PostcodeCode>97122</ram:PostcodeCode>',
    '<ram:GrandTotalAmount>400.00</ram:GrandTotalAmount>', '<udt:DateTimeString format="102">20270118</udt:DateTimeString>']) expect(r.ae).toContain(x);
  for (const x of ['<ram:TypeCode>381</ram:TypeCode>', '<ram:CategoryCode>O</ram:CategoryCode>', 'article 294 du CGI', '<ram:IssuerAssignedID>F-2026-001</ram:IssuerAssignedID>']) expect(r.av).toContain(x);
  expect(r.av).not.toContain('schemeID="VA"');
  expect(r.av).not.toContain('RateApplicablePercent');
});

test('lien de signature d’un devis : page du client seule, lien non valable sans réseau', async ({ page }) => {
  await page.goto('/?signer=' + 'a'.repeat(36));
  await expect(page.locator('#v-signer')).toBeVisible();
  await expect(page.locator('#v-accueil')).toBeHidden();
  await expect(page.locator('#sg_c')).toContainText('Lien non valable');
  await page.goto('/?signer=pas-un-code');
  await expect(page.locator('#v-signer')).toBeHidden();
  await expect(page.locator('#v-accueil')).toBeVisible();
});

test('devis à signer sur téléphone : rien ne dépasse du cadre, les montants sont visibles ; tableau normal sur ordinateur', async ({ page }) => {
  const ligne = '<tr><td>Fourniture et pose de carrelage grès cérame grand format</td><td class="n">12.5</td><td>m²</td><td class="n">1 125,00 €</td><td class="n">14 062,50 €</td></tr>';
  const devis = '<div class="pdf-s"><div class="tw"><table><tr><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU HT</th><th class="n">Total HT</th></tr><tr class="ptl"><td colspan="5">1. Carrelage et faïence</td></tr>' + ligne + '<tr class="sst"><td colspan="4">Sous-total Carrelage et faïence</td><td class="n">14 062,50 €</td></tr></table></div></div>';
  const situation = '<div class="pdf-s"><div class="tw"><table class="tsit"><tr><th rowspan="2">Désignation</th><th class="n" rowspan="2">Marché HT</th><th class="c" colspan="3">Avancement</th><th class="n" rowspan="2">À facturer HT</th></tr><tr><th class="n">Mois passé</th><th class="n">Ce mois</th><th class="n">Cumulé</th></tr><tr><td>Maçonnerie des murs porteurs</td><td class="n">114 062,50 €</td><td class="n">33,33 %</td><td class="n">33,33 %</td><td class="n">66,66 %</td><td class="n">38 017,03 €</td></tr></table></div></div>';
  await page.goto('/'); await pret(page);
  for (const largeur of [320, 390, 1100]) {
    await page.setViewportSize({ width: largeur, height: 740 });
    for (const html of [devis, situation]) {
      await page.evaluate(h => { document.querySelectorAll('.sg-doc').forEach(x => x.remove()); const f = document.createElement('iframe'); f.className = 'sg-doc'; f.setAttribute('sandbox', ''); document.body.prepend(f); remplirCadre(h); }, html);
      const cadre = page.frameLocator('.sg-doc'), total = cadre.locator('td.n').last();
      await expect(total).toBeVisible();
      await expect(cadre.locator('.tw table')).toHaveCSS('display', largeur < 560 ? 'block' : 'table');
      const m = await cadre.locator('body').evaluate(b => ({ l: innerWidth, d: Math.max(b.scrollWidth, ...[...b.querySelectorAll('td')].map(x => x.getBoundingClientRect().right)) }));
      expect(m.d, 'largeur ' + largeur).toBeLessThanOrEqual(m.l);
    }
  }
  // Message du navigateur de test propre à un cadre isolé (sandbox) : sans effet, écarté ici seulement
  for (let i = erreurs.length; i--;) if (/'serviceWorker' property.*sandboxed/.test(erreurs[i])) erreurs.splice(i, 1);
});

test('paiements : retard calculé, textes de relance (rappel, relance, mise en demeure)', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const r = await page.evaluate(() => {
    E = { nom: 'BTP Test' };
    const s = { reste: 585, echeance: '2026-01-05', numero: 'F-2026-001', date_emission: '2025-12-06', client_nom: 'SARL Client', client_siren: '123456789' };
    const futur = Object.assign({}, s, { echeance: '2099-01-01' }), paye = Object.assign({}, s, { reste: 0 }), part = Object.assign({}, s, { client_siren: null });
    return { e: etatPaiement(s), f: etatPaiement(futur), p: etatPaiement(paye), t1: texteRelance(s, 1), t2: texteRelance(s, 2), t3: texteRelance(s, 3), t3p: texteRelance(part, 3) };
  });
  expect(r.e.c).toBe('retard'); expect(r.e.t).toMatch(/En retard de \d+ jours/);
  expect(r.f.t).toBe('À payer avant le 01/01/2099'); expect(r.p.t).toBe('✅ Payée');
  expect(r.t1).toContain('Bonjour SARL Client'); expect(r.t1).toContain('la facture n° F-2026-001 du 06/12/2025 reste à régler'); expect(r.t1).toContain('BTP Test');
  expect(r.t2).toContain('sous 8 jours'); expect(r.t2).toContain('L441-10');
  expect(r.t3).toContain('mise en demeure'); expect(r.t3).toContain('procédure de recouvrement');
  expect(r.t3p).not.toContain('L441-10');
});

test('logo de l’entreprise : ajouté, réduit, affiché sur le document, retiré ; SVG refusé', async ({ page }) => {
  await page.goto('/');
  await page.setInputFiles('#e_logo_f', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>') });
  await expect(page.locator('#e_logo_m')).toContainText('PNG ou JPG');
  await page.setInputFiles('#e_logo_f', path.join(__dirname, 'fichiers', 'logo-test.png'));
  await expect(page.locator('#e_logo_m')).toContainText('Logo enregistré');
  expect(await page.evaluate(() => [$('e_logo_v').hidden, $('e_logo_x').hidden, $('e_logo_b').textContent])).toEqual([false, false, 'Changer le logo']);
  await expect(page.locator('#sheet img.logo')).toHaveCount(1);
  const taille = await page.evaluate(() => { const i = new Image(); i.src = LOGO; return new Promise(r => { i.onload = () => r([i.width, i.height, LOGO.slice(0, 22), localStorage.getItem('bd_logo') === LOGO]); }); });
  expect(taille).toEqual([600, 200, 'data:image/png;base64,', true]);
  await page.reload();
  await expect(page.locator('#sheet img.logo')).toHaveCount(1);
  await page.evaluate(() => $('e_logo_x').click());
  await expect(page.locator('#sheet img.logo')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('bd_logo'))).toBeNull();
});

test.describe('application installable', () => {
  test.use({ serviceWorkers: 'allow' });
  test('fiche de l’application, icônes, service worker et ouverture sans réseau', async ({ page, context, request }) => {
    const m = await (await request.get('/manifest.webmanifest')).json();
    expect(m.short_name).toBe('Kazdom');
    expect(m.display).toBe('standalone');
    expect(m.icons.map(i => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(m.icons.some(i => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect((await request.get('/' + i.src)).headers()['content-type']).toBe('image/png');
    expect((await request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /^manifest\.webmanifest/);
    await expect(page.locator('#f_inst')).toBeVisible();
    await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).active), { timeout: 10_000 }).toBe(true);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // Sans réseau : l'écran s'ouvre quand même depuis la copie locale
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#acc_pub h1')).toBeVisible();
    await context.setOffline(false);
    // Lien du pied de page : ouvre les explications dans la FAQ
    await page.waitForLoadState('networkidle');
    await expect(async () => {
      await page.click('#f_inst');
      await expect(page.locator('#faq_app')).toHaveAttribute('open', '', { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await expect(page.locator('#inst_t')).toContainText('Partager');
    // Accueil, tout en bas : boutons iPhone et Android avec les étapes
    await page.goto('/#accueil');
    await expect(page.locator('#acc_app .app-b')).toHaveCount(2);
    await page.click('#acc_app [data-os="ios"]');
    await expect(page.locator('#app_aide')).toContainText('Sur l’écran d’accueil');
    await expect(page.locator('#app_aide')).toContainText('Safari');
    await page.click('#acc_app [data-os="android"]');
    await expect(page.locator('#app_aide')).toContainText('Chrome');
    await expect(page.locator('#acc_app [data-os="android"]')).toHaveClass(/on/);
  });
});

test('Nouveau document : facture, avoir ou avenant rattaché (devis accepté, facture émise) ; « Émettre la facture » caché sur un devis', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(s => s.hidden = s.id != 'v-espace'); ongletEspace('doc'); });
  await expect(page.locator('#em')).toBeHidden();
  await expect(page.locator('#type option')).toHaveText(['Devis', 'Facture (sur un devis accepté)', 'Avoir (sur une facture émise)', 'Avenant (sur une facture émise)']);
  // Aide dans une bulle « i » : cachée, affichée au toucher
  await expect(page.locator('#type_i')).toBeHidden();
  await page.click('[aria-controls="type_i"]');
  await expect(page.locator('#type_i')).toContainText('choisissez-le dans « Type »');
  // sans compte : invitation à se connecter, l'éditeur est masqué
  await page.selectOption('#type', 'Facture');
  await expect(page.locator('#rat')).toContainText('Connectez-vous');
  await expect(page.locator('#lots')).toBeHidden();
  await expect(page.locator('#cli')).toBeHidden();
  await expect(page.locator('#em')).toBeHidden();
  await expect(page.locator('#terr')).toBeHidden();
  expect(await page.evaluate(() => document.body.classList.contains('rat'))).toBe(false);
  await page.click('#rat_x');
  await expect(page.locator('#terr')).toBeVisible();
  await expect(page.locator('#type')).toHaveValue('Devis');
  await expect(page.locator('#rat')).toBeHidden();
  await expect(page.locator('#cli')).toBeVisible();
  // avec des documents
  await page.evaluate(() => {
    S = { user: { id: 'x' } };
    DOCS = [
      { id: 'd1', type: 'devis', numero: 'D-2026-001', statut: 'accepte', total_ttc: 1000, clients: { nom: 'Martin' }, signatures_devis: [] },
      { id: 'd2', type: 'devis', numero: 'D-2026-002', statut: 'envoye', total_ttc: 500, clients: { nom: 'Durand' }, signatures_devis: [] },
      { id: 'd3', type: 'devis', numero: 'D-2026-003', statut: 'brouillon', total_ttc: 300, signatures_devis: [] },
      { id: 'a1', type: 'devis', numero: 'D-2026-001-A1', statut: 'accepte', avenant_de: 'd1', total_ttc: 200, signatures_devis: [] },
      { id: 'f1', type: 'facture', numero: 'F-2026-001', statut: 'envoye', devis_origine: 'd1', total_ttc: 300 },
      { id: 'f2', type: 'facture', numero: 'BR-x', statut: 'brouillon', devis_origine: 'd1', total_ttc: 100 }];
  });
  await page.selectOption('#type', 'Facture');
  await expect(page.locator('#rat_s option:not([disabled])')).toHaveText(['D-2026-001 · Martin · 1 000,00 €']);
  await expect(page.locator('#rat_s option[disabled]')).toHaveText(['D-2026-002 · Durand · 500,00 €']);
  await expect(page.locator('#rat_go')).toBeVisible();
  await page.selectOption('#type', 'Avoir');
  await expect(page.locator('#rat .rat-q')).toContainText('facture émise rattacher l’avoir');
  await expect(page.locator('#rat_s option')).toHaveText(['F-2026-001 · 300,00 €']);
  await page.selectOption('#type', 'Avenant');
  await expect(page.locator('#rat .rat-q')).toContainText('l’avenant');
  await page.evaluate(() => { DOCS = DOCS.filter(d => d.type == 'devis' && d.statut != 'accepte'); });
  await page.selectOption('#type', 'Facture');
  await expect(page.locator('#rat')).toContainText('Aucun devis accepté');
  await expect(page.locator('#rat')).toContainText('en attente : D-2026-002');
  await expect(page.locator('#rat_go')).toHaveCount(0);
  await page.click('#rat_x');
  await expect(page.locator('#rat')).toBeHidden();
  await expect(page.locator('#type')).toHaveValue('Devis');
  // une facture ouverte dans l'éditeur : type verrouillé, bouton « Émettre »
  await page.evaluate(() => { CUR = { type: 'facture', dev: 'd1' }; $('type').value = 'Facture'; emR(); });
  await expect(page.locator('#em')).not.toHaveAttribute('hidden', '');
  await expect(page.locator('#type')).toBeDisabled();
  await expect(page.locator('#type_i')).toBeHidden();
  await page.click('#nw');
  await expect(page.locator('#type')).toHaveValue('Devis');
  await expect(page.locator('#type')).toBeEnabled();
});

test('retenue de garantie : un an après la réception, état, répartition du montant reçu', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => ({
    an: ajouterUnAn('2025-03-15'), bis: ajouterUnAn('2024-02-29'),
    ok: etatRetenue(0, '2030-01-01').c, sans: etatRetenue(10, null).t, lib: etatRetenue(10, '2020-01-01').t, att: etatRetenue(10, '2999-01-01').c,
    rep: repartirRetenue([{ id: 'a', retenue_reste: 27.13 }, { id: 'b', retenue_reste: 0 }, { id: 'c', retenue_reste: 54.25 }], 50),
    trop: repartirRetenue([{ id: 'a', retenue_reste: 10 }], 12).surplus
  }));
  expect(r.an).toBe('2026-03-15');
  expect(r.bis).toBe('2025-03-01');
  expect(r.ok).toBe('ok');
  expect(r.sans).toBe('Indiquez la date de réception des travaux');
  expect(r.lib).toBe('🔔 Libérable depuis le 01/01/2020');
  expect(r.att).toBe('att');
  expect(r.rep).toEqual({ l: [{ id: 'a', m: 27.13 }, { id: 'c', m: 22.87 }], surplus: 0 });
  expect(r.trop).toBe(2);
});

test('avenant : en-tête, travaux en moins (quantité négative), nouveau montant des travaux', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  await expect(page.locator('#mo_go')).toBeHidden();
  await page.evaluate(() => { CUR = { type: 'devis', avDe: 'x', avN: 2, avNum: 'D-2026-001', avDate: '2026-12-01T12:00:00', avBase: 1000, avPrev: 200, avF: 'f', avFNum: 'F-2026-004' }; $('aco').value = 0; L = [{ t: true, l: 'Plomberie', u: '', q: 0, p: 0 }, { l: 'Prise en plus', u: 'u', q: 2, p: 100 }]; lines(); emR(); });
  await expect(page.locator('#mo_go')).toBeVisible(); await expect(page.locator('#cat_c')).toBeHidden(); await expect(page.locator('#doc_c')).toBeHidden();
  await expect(page.locator('#type_i')).toBeHidden();
  // Ni lignes ni totaux : seulement le récapitulatif de l'avenant
  await expect(page.locator('#lines_c')).toBeHidden(); await expect(page.locator('#tot_c')).toBeHidden();
  await expect(page.locator('#av_rec')).toContainText('Prise en plus');
  await expect(page.locator('#mq')).not.toContainText('déchets');
  await page.click('#mo_go');
  await page.click('#mo [data-mof="n:Plomberie"]');
  await page.fill('#mof_l', 'faïence'); await page.fill('#mof_p', '50'); await page.click('#mo [data-mofa="-"]');
  await page.click('#mo .chp-x');
  expect(await page.evaluate(() => L.map(l => [l.l, l.q]))).toEqual([['Plomberie', 0], ['Prise en plus', 2], ['En moins : faïence', -1]]);
  await expect(page.locator('#av_rec .mo-rec')).toContainText(/Moins-values −50,00\s€ HT/);
  const sh = page.locator('#sheet');
  await expect(sh.locator('h3')).toContainText('AVENANT');
  await expect(sh).toContainText('Avenant n° 2 au devis n° D-2026-001 du 01/12/2026');
  await expect(sh).toContainText('Suite à la facture n° F-2026-004');
  await expect(sh).toContainText(/Montant initial du devis : 1\s000,00\s€ HT · avenants précédents : 200,00\s€ HT · cet avenant : 150,00\s€ HT/);
  await expect(sh).toContainText(/Nouveau montant des travaux : 1\s350,00\s€ HT/);
  await expect(sh).toContainText('Avenant valable 30 jours. Les autres conditions du devis n° D-2026-001 restent inchangées.');
  await expect(sh).not.toContainText('Acompte à la commande');
  // Nouveau document : plus d'avenant
  await page.click('#nw');
  await expect(page.locator('#mo_go')).toBeHidden(); await expect(page.locator('#cat_c')).toBeVisible();
  await expect(sh.locator('h3')).toContainText('DEVIS');
  await expect(page.locator('#type_i')).toBeAttached();
});

test('Mes documents : un seul dossier Chantiers (devis, avenants, factures, avoirs de chaque chantier)', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('docs'); });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const S = (id, o) => Object.assign({ id, statut: 'brouillon', total_ttc: 100, clients: { nom: 'Mme A' } }, o);
    DOCS = [
      S('d5', { type: 'devis', numero: 'D-2026-005', statut: 'refuse', created_at: '2026-12-09' }),
      S('d4', { type: 'devis', numero: 'D-2026-004', statut: 'envoye', created_at: '2026-12-08', signatures_devis: [{ statut: 'en_attente', expire_le: '2099-01-01' }] }),
      S('fa', { type: 'facture', numero: 'BR-ABCDEFGH', type_facture: 'normale', devis_origine: 'd1', facture_auto: true, created_at: '2026-12-08' }),
      S('a1', { type: 'devis', numero: 'D-2026-001-A1', avenant_numero: 1, avenant_de: 'd1', avenant_depuis: 'f1', created_at: '2026-12-07' }),
      S('av', { type: 'avoir', numero: 'A-2026-001', statut: 'envoye', facture_origine: 'f2', created_at: '2026-12-06' }),
      S('f2', { type: 'facture', numero: 'F-2026-002', statut: 'envoye', type_facture: 'normale', devis_origine: 'd2', created_at: '2026-12-05' }),
      S('f1', { type: 'facture', numero: 'F-2026-001', statut: 'envoye', type_facture: 'acompte', devis_origine: 'd1', created_at: '2026-12-04' }),
      S('d3', { type: 'devis', numero: 'D-2026-003', created_at: '2026-12-03', objet: 'Rénovation cuisine', signatures_devis: [{ statut: 'annule', expire_le: '2099-01-01' }] }),
      S('d2', { type: 'devis', numero: 'D-2026-002', created_at: '2026-12-02', _fac: true, chantier_id: 'cB', chantiers: { nom: 'Case B' } }),
      S('d1', { type: 'devis', numero: 'D-2026-001', statut: 'accepte', created_at: '2026-12-01', _fac: true, chantier_id: 'cA', chantiers: { nom: 'Villa A' } })];
    ouvrirClasseur('devis'); });
  await expect(page.locator('#dl_f [data-dlf]').first()).toHaveAttribute('data-dlf', 'chantiers');
  await expect(page.locator('#dl_f [data-dlf="devis"], #dl_f [data-dlf="factures"]')).toHaveCount(0);
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toHaveClass(/on/);
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toContainText('4 chantiers');
  // Un dossier ouvert cache les autres ; « ← Tous les dossiers » les remontre
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toBeHidden();
  await page.click('#dl_f [data-dlr]');
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toBeVisible();
  await expect(page.locator('#dl .item')).toHaveCount(0);
  await expect(page.locator('#dl_f [data-dlr]')).toHaveCount(0);
  await page.click('#dl_f [data-dlf="chantiers"]');
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toBeHidden();
  const tx = async () => (await page.locator('#dl .item > span:first-child').allInnerTexts()).map(x => x.split('\n')[0]);
  const sf = async () => (await page.locator('#dl .dl-sf > summary').allInnerTexts()).map(x => x.replace(/\s+/g, ' ').trim());
  expect(await sf()).toEqual(['🏗️ Villa A Mme A · 1 devis · 1 avenant · 2 factures', '🏗️ Case B Mme A · 1 devis · 1 facture · 1 avoir', '🏗️ Rénovation cuisine Mme A · 1 devis', '🏗️ Sans chantier Mme A · 2 devis']);
  expect(await tx()).toEqual(['🔒 Devis D-2026-001 ✅ accepté', 'Avenant D-2026-001-A1', '🔒 Facture d’acompte F-2026-001', 'Facture (à émettre)',
    'Devis D-2026-002 · brouillon', '🔒 Facture F-2026-002', '🔒 Avoir A-2026-001',
    'Devis D-2026-003 · brouillon', 'Devis D-2026-004 · ⏳ en signature', 'Devis D-2026-005 · refusé']);
  // Sous-dossiers fermés par défaut ; ouverts au toucher, et gardés ouverts
  await page.evaluate(() => { localStorage.removeItem('bd_dlo'); listeDocs(); });
  await expect(page.locator('#dl .dl-sf[open]')).toHaveCount(0);
  await page.locator('#dl .dl-sf > summary', { hasText: 'Case B' }).click();
  await expect(page.locator('#dl .item', { hasText: 'D-2026-002' })).toBeVisible();
  await page.evaluate(() => listeDocs());
  await expect(page.locator('#dl .dl-sf[open]')).toHaveCount(1);
  await page.evaluate(() => { localStorage.setItem('bd_dlo', 'tous'); listeDocs(); });
  // Ancien dossier gardé en mémoire (« devis » / « factures ») : on retombe sur « Chantiers »
  await page.evaluate(() => ouvrirClasseur('factures'));
  expect(await page.evaluate(() => sessionStorage.getItem('bd_dlf'))).toBe('chantiers');
  expect(await page.evaluate(() => [etapeDevis({ statut: 'brouillon' }), etapeDevis({ statut: 'brouillon', signatures_devis: [{ statut: 'en_attente' }] }), etapeDevis({ statut: 'envoye' }), etapeDevis({ statut: 'accepte' }), etapeDevis({ statut: 'refuse' })])).toEqual(['bro', 'env', 'env', 'acc', 'ref']);
});

test('situation de travaux : avancement du mois passé, de ce mois et cumulé ; pas de catalogue', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = x.id != 'v-espace'); ongletEspace('doc'); });
  await expect(page.locator('#cat_c')).toBeVisible();
  await page.evaluate(() => { $('type').value = 'Facture'; CUR = { type: 'facture', dev: 'd1', tf: 'situation', sit: 2 };
    L = [{ t: true, l: 'Gros œuvre', u: '', q: 0, p: 0 }, { l: 'Dalle', u: 'm²', q: 10, p: 100, a: 30, df: 300 }, { l: 'Mur', u: 'm²', q: 4, p: 50, a: 0, df: 0 }]; lines(); tot(); });
  await expect(page.locator('#cat_c')).toBeHidden();
  await expect(page.locator('#doc_c')).toBeHidden();
  await page.click('#cli_v');
  await expect(page.locator('#doc_c')).toBeVisible();
  await expect(page.locator('#cli_v')).toHaveText('Masquer les renseignements du client');
  await page.click('#cli_v');
  await expect(page.locator('#doc_c')).toBeHidden();
  const l1 = page.locator('#lines .line.sit').first();
  await expect(l1.locator('input[readonly]').first()).toHaveValue('30 %');
  await page.fill('#lm1', '20');
  await expect(page.locator('#la1')).toHaveValue('50');
  await expect(page.locator('#lt1')).toHaveValue(/200,00/);
  await page.fill('#la2', '25');
  await expect(page.locator('#lm2')).toHaveValue('25');
  // pas moins que le mois passé : le cumul revient au mois passé
  await page.fill('#la1', '10'); await page.locator('#la1').blur();
  await expect(page.locator('#la1')).toHaveValue('30');
  await expect(page.locator('#lm1')).toHaveValue('0');
  await page.fill('#lm1', '20');
  const t = await page.locator('#sheet table.tsit').innerText();
  expect(t).toContain('Mois passé'); expect(t).toContain('Ce mois'); expect(t).toContain('Cumulé');
  await expect(page.locator('#sheet table.tsit tr', { hasText: 'Dalle' })).toContainText(/30 %\s*20 %\s*50 %\s*200,00/);
  await expect(page.locator('#sheet tr.ptl td')).toHaveAttribute('colspan', '6');
  await page.click('#nw');
  await expect(page.locator('#cat_c')).toBeVisible();
  await expect(page.locator('#doc_c')).toBeVisible();
  await expect(page.locator('#cli_v')).toBeHidden();
});

test('temps par salarié : heures et coût par période, répartition par chantier, salarié retiré', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => {
    const sals = [{ id: 's1', nom: 'Jean', actif: true }, { id: 's2', nom: 'Marc', actif: true }, { id: 's3', nom: 'Ancien', actif: false }, { id: 's4', nom: 'Parti', actif: false }];
    const deps = [
      { salarie_id: 's1', chantier_id: 'c1', date_depense: '2026-12-02', heures: 8, montant_ht: 240 },
      { salarie_id: 's1', chantier_id: 'c2', date_depense: '2026-12-03', heures: 3.5, montant_ht: 105 },
      { salarie_id: 's1', chantier_id: 'c1', date_depense: '2026-11-30', heures: 8, montant_ht: 240 },
      { salarie_id: 's3', chantier_id: 'c1', date_depense: '2026-12-05', heures: 2, montant_ht: 50 },
      { salarie_id: null, chantier_id: 'c1', date_depense: '2026-12-05', heures: 4, montant_ht: 100 }];
    return tempsParSalarie(deps, sals, '2026-12-01', '2026-12-31');
  });
  expect(r.map(t => t.nom)).toEqual(['Jean', 'Ancien', 'Marc']);
  expect(r[0]).toMatchObject({ h: 11.5, m: 345, parCh: { c1: 8, c2: 3.5 } });
  expect(r[2]).toMatchObject({ h: 0, m: 0 });
});

test('photo de facture : lecture du fournisseur, de la date, du numéro et des montants', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => [
    lireFacture('MATÉRIAUX DES ÎLES SARL\nZI de la Jambette, 97232 Le Lamentin\nTél. 0596 00 00 00\nFacture N° FA-2026-0412\nDate : 05/12/2026\nCiment 35 kg  10  8,90  89,00\nParpaings  200  1,25  250,00\nTotal HT 339,00 €\nTVA 8,5 % 28,82 €\nTotal TTC 367,82 €'),
    lireFacture('Quincaillerie Caraïbe\nTICKET 15.11.26\nTOTAL TTC 1.234,56\nTVA 96,56'),
    lireFacture('Bois & Co\nNet à payer : 120,00'),
    lireFacture('Photo floue sans chiffres'),
    nombreLu('1 234,56'), nombreLu('1.234,56'), nombreLu('1234.56')
  ]);
  expect(r[0]).toMatchObject({ fournisseur: 'MATÉRIAUX DES ÎLES SARL', numero: 'FA-2026-0412', date: '2026-12-05', ht: 339, tva: 28.82, ttc: 367.82, ttcSeul: false });
  expect(r[1]).toMatchObject({ fournisseur: 'Quincaillerie Caraïbe', date: '2026-11-15', ttc: 1234.56, ht: 1138, ttcSeul: false });
  expect(r[2]).toMatchObject({ fournisseur: 'Bois & Co', ht: 120, ttcSeul: true });
  expect(r[3]).toMatchObject({ ht: null, date: null, numero: null });
  expect(r.slice(4)).toEqual([1234.56, 1234.56, 1234.56]);
});

test('synthèse des opérations : chiffres de la période, semaine du lundi au dimanche', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => {
    const R = { ch: [{ id: 'c1' }, { id: 'c2' }], sal: [], suivi: [{ reste: 500, echeance: '2026-01-01' }, { reste: 0, echeance: '2026-01-01' }],
      docs: [{ id: 'd1', chantier_id: 'c1', type: 'devis', statut: 'accepte', total_ht: 1000, created_at: '2026-12-02T10:00:00Z' },
        { id: 'd3', chantier_id: 'c1', type: 'devis', statut: 'envoye', total_ht: 300, created_at: '2026-12-05T10:00:00Z' }, { id: 'v1', chantier_id: 'c1', type: 'devis', statut: 'envoye', avenant_de: 'd1', total_ht: 50, created_at: '2026-12-06T10:00:00Z' }, { id: 'f1', chantier_id: 'c1', type: 'facture', statut: 'envoye', total_ht: 1000, total_ttc: 1085, acompte_deduit: 0, date_emission: '2026-12-10' },
        { id: 'd2', chantier_id: 'c2', type: 'devis', statut: 'accepte', total_ht: 2000 }, { id: 'f2', chantier_id: 'c2', type: 'facture', statut: 'brouillon', total_ht: 900, total_ttc: 900, date_emission: null },
        { id: 'a1', chantier_id: 'c2', type: 'avoir', statut: 'envoye', total_ht: 100, total_ttc: 108.5, date_emission: '2026-11-30' }],
      paie: [{ document_id: 'f1', montant: 585, date_paiement: '2026-12-12' }],
      deps: [{ chantier_id: 'c1', montant_ht: 200, date_depense: '2026-12-01', categorie: 'materiaux' }, { chantier_id: 'c1', montant_ht: 240, heures: 8, salarie_id: 's1', date_depense: '2026-12-03', categorie: 'main_oeuvre' }, { chantier_id: 'c2', montant_ht: 50, date_depense: '2026-11-01', categorie: 'autre' }] };
    RT = R;
    RTP = 'mois';
    return { cmp: [compare(110, 100), compare(50, 100), compare(5, 0), compare(0, 0)], cc: [compareC(110, 100).c, compareC(110, 100, 1).c, compareC(50, 100).c, compareC(50, 100, 1).c, compareC(5, 0, 1).c], prec: periodePrec('an'), dec: syntheseChiffres(R, '2026-12-01', '2026-12-31'), tout: syntheseChiffres(R, '0000-01-01', '9999-12-31'),
      lundi: lundiDe('2026-12-19'), dim: lundiDe('2026-12-20'), suite: jPlus('2026-12-28', 6), fin: finMois('2026-02') };
  });
  expect(r.dec).toMatchObject({ fact: 1000, nbF: 1, enc: 585, dep: 440, reste: 500, res: 560, cours: 1, term: 1,
    tva: 45.83, tres: 145, h: 8, coutH: 240, retN: 1, retM: 500, attN: 1, attM: 300, envN: 2, accN: 1 });
  expect(r.tout).toMatchObject({ fact: 900, dep: 490, res: 410 });
  expect(r.cmp).toEqual(['▲ +10\u00a0% vs mois dernier', '▼ −50\u00a0% vs mois dernier', 'rien le mois dernier', '']);
  // Hausse du facturé = vert, hausse des dépenses = rouge (et l'inverse pour une baisse)
  expect(r.cc).toEqual(['sy-bon', 'sy-mal', 'sy-mal', 'sy-bon', 'sy-mal']);
  expect(r.prec[0].slice(5)).toBe('01-01');
  expect([r.lundi, r.dim, r.suite, r.fin]).toEqual(['2026-12-14', '2026-12-14', '2027-01-03', '2026-02-28']);
});

test('rappels « À faire » : facture à émettre, facture en retard, devis sans réponse depuis 15 jours', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const r = await page.evaluate(() => {
    const j = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
    const docs = [
      { id: 'd1', type: 'devis', statut: 'envoye', numero: 'D-2026-001', total_ttc: 1085, envoye_le: j(20), created_at: j(30), clients: { nom: 'Client A' } },
      { id: 'd2', type: 'devis', statut: 'envoye', numero: 'D-2026-002', total_ttc: 500, envoye_le: j(3), created_at: j(30) },
      { id: 'd3', type: 'devis', statut: 'accepte', numero: 'D-2026-003', total_ttc: 500, envoye_le: j(40), created_at: j(40) },
      { id: 'f1', type: 'facture', statut: 'brouillon', numero: 'BR-1', type_facture: 'normale', total_ttc: 1085 }];
    const suivi = { f2: { id: 'f2', numero: 'F-2026-001', type_facture: 'normale', reste: 300, echeance: j(5).slice(0, 10), client_nom: 'Client B' },
      f3: { id: 'f3', numero: 'F-2026-002', type_facture: 'normale', reste: 0, echeance: j(50).slice(0, 10) } };
    const l = listeRappels(docs, suivi);
    E = { nom: 'Entreprise Test' };
    return { k: l.map(x => x.k + ':' + x.id), t: l.map(x => x.t), txt: texteRelanceDevis(docs[0]) };
  });
  expect(r.k).toEqual(['retard:f2', 'emettre:f1', 'devis:d1']);
  expect(r.t[0]).toContain('en retard de 5 jours');
  expect(r.t[2]).toContain('sans réponse depuis 20 jours');
  expect(r.txt).toContain('devis n° D-2026-001');
  expect(r.txt).toContain('Entreprise Test');
});

test('Mon espace : onglets en icônes, carte Tâches réduite (« Plus de détails » gardé), bulle d’aperçu sur le côté', async ({ page }) => {
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = x.id != 'v-espace'); ongletEspace('doc'); L = [{ l: 'Dalle béton', u: 'm²', q: 10, p: 50 }]; lines(); });
  await expect(page.locator('#es_tabs .est')).toHaveText(['Nouveau', 'Documents', 'Synthèse', 'Entreprise', 'Abonnement']);
  await expect(page.locator('#es_tabs svg')).toHaveCount(5);
  // « Plus de détails » : on le ferme, le choix est gardé pour la prochaine fois
  await page.evaluate(() => { $('plus').open = true; });
  await expect(page.locator('#cadr')).toBeVisible();
  await page.click('#plus > summary');
  await expect(page.locator('#cadr')).toBeHidden();
  await expect(page.locator('#cli')).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('bd_plus'))).toBe('0');
  // Bulle : total TTC, le rendu du document s'ouvre en grand
  const b = page.locator('#go');
  await expect(b).toBeVisible();
  await expect(b).toContainText('542,50');
  const box = await b.boundingBox();
  expect(box.x).toBeGreaterThan(300);
  await b.click();
  await expect(page.locator('#a4_plein')).toBeVisible();
  await expect(page.locator('#a4_plein')).toContainText('Dalle béton');
  await expect(b).toBeHidden();
  await page.click('#a4_plein .a4-x');
  await expect(page.locator('#a4_plein')).toBeHidden();
  await page.evaluate(() => ongletEspace('docs'));
  await expect(b).toBeHidden();
});

test('cases toutes de la même hauteur ; TVA, remise et acompte repliés avec leur résumé', async ({ page }) => {
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = x.id != 'v-espace'); ongletEspace('doc'); });
  const h = await page.evaluate(() => ['type', 'terr', 'cha', 'tva', 'rem', 'aco', 'delai', 'notes'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().height)));
  expect(new Set(h).size).toBe(1);
  await expect(page.locator('#reg_r')).toHaveText('TVA 8,5 % · sans remise · acompte 30 %');
  await page.fill('#rem', '5'); await page.selectOption('#tva', '2.1');
  await expect(page.locator('#reg_r')).toHaveText('TVA 2,1 % · remise 5 % · acompte 30 %');
  await page.selectOption('#tva', '8.5'); await page.check('#alq');
  await expect(page.locator('#reg_r')).toContainText('TVA autoliquidée');
  await page.click('#reg > summary');
  await expect(page.locator('#tva')).toBeHidden();
  await expect(page.locator('#ttc')).toBeVisible();
});

test('démonstration sans compte : devis d’exemple, rien n’est enregistré, tout est vidé en quittant', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => localStorage.setItem('bd_p', JSON.stringify({ nom: 'Mon entreprise à moi' })));
  await page.reload(); await page.waitForLoadState('networkidle');
  await expect(page.locator('#h_demo')).toBeVisible();
  await page.click('#h_demo');
  await expect(page).toHaveURL(/#demo$/);
  await expect(page.locator('#v-espace')).toBeVisible();
  await expect(page.locator('#v-accueil')).toBeHidden();
  await expect(page.locator('#demo_b')).toContainText('Essayez un devis, sans compte');
  await expect(page.locator('#es_tabs')).toBeHidden();
  await expect(page.locator('#cli')).toHaveValue('M. et Mme Exemple');
  expect(await page.evaluate(() => [L.length, L.filter(l => l.t).length])).toEqual([10, 3]); // 3 parties, 7 prestations
  await expect(page.locator('#sheet')).toContainText('Receveur et paroi de douche');
  await expect(page.locator('#sheet')).toContainText('Votre entreprise');
  await expect(page.locator('#bt')).toContainText('3 562,06');
  // on peut modifier librement : ajouter une prestation du catalogue
  await page.locator('#cat .item').first().click();
  await page.locator('.chp-p', { hasText: '3. Plomberie' }).click();
  await expect(page.locator('#sheet')).toContainText('Récapitulatif');
  // « Enregistrer » : explication, rien n'est gardé dans le téléphone
  await page.click('#sv');
  await expect(page.locator('#demo_fin')).toBeVisible();
  await expect(page.locator('#demo_fin')).toContainText('rien n’est enregistré');
  expect(await page.evaluate(() => [localStorage.getItem('bd_d'), JSON.parse(localStorage.getItem('bd_p')).nom])).toEqual([null, 'Mon entreprise à moi']);
  await page.click('#demo_c');
  await expect(page.locator('#demo_fin')).toBeHidden();
  // quitter : éditeur vidé, informations de l'entreprise du téléphone remises
  await page.click('#demo_b a[href="#accueil"]');
  await expect(page.locator('#v-accueil')).toBeVisible();
  expect(await page.evaluate(() => [$('cli').value, L.length, $('e_nom').value, document.body.classList.contains('demo')])).toEqual(['', 0, 'Mon entreprise à moi', false]);
  // lien aussi depuis la page « Créer un compte »
  await page.goto('/#inscription');
  await expect(page.locator('#v-connexion a[href="#demo"]')).toBeVisible();
});

test('référencement Google : description, adresse officielle, image de partage, données structurées, robots et plan du site', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Kazdom – Devis et factures BTP Antilles-Guyane');
  expect(await page.evaluate(() => [...document.querySelectorAll('link[rel="icon"]')].map(l => l.getAttribute('href')))).toEqual(['/favicon.ico', '/icons/favicon-96.png', '/icons/icon-192.png']);
  for (const u of ['/favicon.ico', '/icons/favicon-96.png', '/icons/icon-192.png']) expect((await request.get(u)).status()).toBe(200);
  const meta = n => page.locator(`meta[name="${n}"], meta[property="${n}"]`).getAttribute('content');
  expect(await meta('description')).toContain('Martinique, Guadeloupe, Guyane');
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://kazdom.fr/');
  expect(await meta('og:image')).toBe('https://kazdom.fr/icons/partage.png');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const app = ld['@graph'].find(x => x['@type'] === 'SoftwareApplication');
  expect(app.offers.map(o => o.price)).toEqual(['29.99', '49.99', '79.99']);
  expect(app.aggregateRating).toBeUndefined(); // aucun avis inventé
  expect((await request.get('/icons/partage.png')).ok()).toBe(true);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://kazdom.fr/sitemap.xml');
  expect(await (await request.get('/sitemap.xml')).text()).toContain('<loc>https://kazdom.fr/</loc>');
});

test('parties numérotées : ajouter une prestation ou une ligne libre directement dans une partie', async ({ page }) => {
  await page.goto('/#demo');
  await expect(page.locator('#lines .p-num')).toHaveText(['1', '2', '3']);
  await expect(page.locator('#lines [data-pq]')).toHaveCount(3);
  await page.locator('#lines [data-pq]').first().fill('location benne');
  await expect(page.locator('#lines [data-pi]').first()).toContainText('Location de benne');
  await page.locator('#lines [data-pi]').first().click();
  expect(await page.evaluate(() => L[3].l)).toContain('Location de benne');
  expect(await page.evaluate(() => L[4].t)).toBe(true);
  await page.locator('#lines [data-pf]').first().click();
  expect(await page.evaluate(() => [L[4].l, L[5].t])).toEqual(['Prestation', true]);
  await expect(page.locator('#sheet')).toContainText('Location de benne');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('grand catalogue : à chaque prestation touchée, on choisit la partie', async ({ page }) => {
  await page.goto('/#demo');
  await page.fill('#q', 'location de benne');
  await page.locator('#cat .item').first().click();
  await expect(page.locator('.chp-p')).toHaveCount(3);
  await expect(page.locator('.chp .chp-n')).toContainText('Location de benne');
  await page.locator('.chp-p', { hasText: '1. Démolition' }).click();
  await expect(page.locator('.chp')).toHaveCount(0);
  expect(await page.evaluate(() => [L[3].l, L[4].t])).toEqual([expect.stringContaining('Location de benne'), true]);
  await expect(page.locator('#tdev')).toContainText('1. Démolition');
  await page.locator('#cat .item').first().click();
  await expect(page.locator('.chp-p.on')).toHaveText(/1\. Démolition/);
  await page.locator('.chp-p', { hasText: '3. Plomberie' }).click();
  expect(await page.evaluate(() => L[L.length - 1].l)).toContain('Location de benne');
  const n = await page.evaluate(() => L.length);
  await page.locator('#cat .item').first().click();
  await page.click('.chp-x');
  expect(await page.evaluate(() => L.length)).toBe(n);
  await page.click('#free');
  await page.locator('.chp-p', { hasText: '2. Carrelage' }).click();
  expect(await page.evaluate(() => [L[8].l, L[9].t])).toEqual(['Prestation', true]);
  await expect(page.locator('#lines [data-n="8"]')).toBeFocused();
});

test('lots : propositions qui défilent, lot écrit à la main, pas de prestation sans lot', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  await expect(page.locator('#lots_b .lotsb-t')).toHaveText('Lots');
  await expect(page.locator('#free')).toHaveText('+ Ajouter une prestation libre');
  expect(await page.locator('#lot_sug .lot-s').count()).toBeGreaterThan(10);
  // Prestation sans lot : on demande de créer un lot d'abord
  await page.locator('#cat .item').first().click();
  await expect(page.locator('.chp-t')).toHaveText('Créez d’abord un lot');
  expect(await page.evaluate(() => L.length)).toBe(0);
  await page.fill('#chp_n', 'Préparation');
  await page.click('#chp_ok');
  expect(await page.evaluate(() => [L[0].t, L[0].l, !!L[1] && !L[1].t])).toEqual([true, 'Préparation', true]);
  // Proposition touchée : nouveau lot, retiré des propositions
  const nom = await page.locator('#lot_sug .lot-s').first().textContent();
  await page.locator('#lot_sug .lot-s').first().click();
  expect(await page.evaluate(() => L[L.length - 1].l)).toBe(nom);
  await expect(page.locator('#lot_sug .lot-s', { hasText: nom })).toHaveCount(0);
  // Lot écrit à la main
  await page.fill('#lot_n', 'Peinture');
  await page.press('#lot_n', 'Enter');
  expect(await page.evaluate(() => L.filter(l => l.t).map(l => l.l))).toEqual(['Préparation', nom, 'Peinture']);
  // Prestation libre : choix du lot
  await page.click('#free');
  await expect(page.locator('.chp-t')).toHaveText('Ajouter dans quel lot\u00a0?');
  await page.locator('.chp-p', { hasText: 'Peinture' }).click();
  expect(await page.evaluate(() => L[L.length - 1].l)).toBe('Prestation');
  await expect(page.locator('#lines [data-pf]').first()).toHaveText('+ Ligne libre dans ce lot');
});

test('avenant : pas de prestation ni de travaux en moins sans lot ; lots de l’avenant nommés « Avenant n° … — lot »', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  await page.evaluate(() => { CUR = { type: 'devis', avDe: 'x', avN: 1, avNum: 'D-2026-001', avDate: '2026-12-01T12:00:00', avBase: 1000, avPrev: 0, avF: 'f', avFNum: 'F-2026-001' }; $('aco').value = 0; L = []; lines(); emR(); });
  // Devis illisible (hors ligne) : la feuille s'ouvre quand même, avec « + Nouveau lot »
  await page.click('#mo_go');
  await page.locator('#mo .mo-nl [data-mols]', { hasText: 'Démolition' }).click();
  await page.click('#mo [data-mof="n:Démolition"]');
  await page.fill('#mof_l', 'Dépose'); await page.fill('#mof_p', '30'); await page.click('#mo [data-mofa="-"]');
  expect(await page.evaluate(() => L.map(l => [!!l.t, l.l, l.q]))).toEqual([[true, 'Démolition', 0], [false, 'En moins : Dépose', -1]]);
  const r = await page.evaluate(() => {
    const neuf = lignesAvenant({ id: 'a', avenant_numero: 1, lignes_document: [{ position: 0, designation: 'Peinture', titre: true, unite: '', quantite: 0, prix_unitaire: 0 }, { position: 1, designation: 'Mur', unite: 'm²', quantite: 2, prix_unitaire: 10 }] });
    const ancien = lignesAvenant({ id: 'b', avenant_numero: 2, lignes_document: [{ position: 0, designation: 'Mur', unite: 'm²', quantite: 2, prix_unitaire: 10 }] });
    return [neuf.map(l => l.l), ancien.map(l => l.l)];
  });
  expect(r).toEqual([['Avenant n° 1 — Peinture', 'Mur'], ['Avenant n° 2', 'Mur']]);
});

test('avenant, travaux en moins : prestations du marché, quantité déduite, prestation ou lot entier retiré', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const r = await page.evaluate(() => {
    const ld = (a) => a.map((x, i) => Object.assign({ position: i, unite: x.u || 'u', quantite: x.q || 0, prix_unitaire: x.p || 0, titre: !!x.t, designation: x.l }));
    const dv = { id: 'd', numero: 'D-2026-001', lignes_document: ld([{ t: 1, l: 'Carrelage' }, { l: 'Pose de carrelage', u: 'm²', q: 20, p: 48 }, { l: 'Plinthes', u: 'ml', q: 15, p: 12 }, { t: 1, l: 'Plomberie' }, { l: 'WC suspendu', q: 2, p: 650 }]) };
    const av1 = { id: 'a1', avenant_numero: 1, lignes_document: ld([{ t: 1, l: 'En moins — Carrelage' }, { l: 'En moins : Pose de carrelage', u: 'm²', q: -5, p: 48 }, { t: 1, l: 'Peinture' }, { l: 'Peinture murs', u: 'm²', q: 30, p: 18 }]) };
    const M = marcheMoins(dv, [av1]);
    L = [];
    const reste0 = resteMo(M);
    const pose = M.lots[0].items[0];
    deduireMo('Carrelage', pose, 4);
    deduireMo('Carrelage', pose, 1);
    const plomb = M.lots.find(l => l.nom === 'Plomberie');
    const r1 = resteMo(M);
    plomb.items.forEach(it => deduireMo('Plomberie', it, r1[it.k]));
    const plinthes = M.lots[0].items[1];
    deduireMo('Carrelage', plinthes, 3, true);
    return { lots: M.lots.map(l => l.nom + ':' + l.items.map(i => i.l).join(',')), reste0: reste0[pose.k], reste: resteMo(M)[pose.k], wc: resteMo(M)[plomb.items[0].k], plinthes: resteMo(M)[M.lots[0].items[1].k], pm: pmAvenant(calc()),
      L: L.map(l => (l.t ? '# ' : '') + l.l + (l.t ? '' : ' ' + l.q + '×' + l.p)) };
  });
  expect(r.lots).toEqual(['Carrelage:Pose de carrelage,Plinthes', 'Plomberie:WC suspendu', 'Avenant n° 1 — Peinture:Peinture murs']);
  expect(r.reste0).toBe(15);
  expect(r.reste).toBe(10);
  expect(r.wc).toBe(0);
  expect(r.L).toEqual(['# Moins-value — Carrelage', 'En moins : Pose de carrelage -5×48', '# Moins-value — Plomberie', 'En moins : WC suspendu -2×650', '# Plus-value — Carrelage', 'En plus : Plinthes 3×12']);
  expect(r.plinthes).toBe(18);
  expect(r.pm.replace(/[\u00a0\u202f]/g, ' ')).toBe(' (plus-values : +36,00 € HT · moins-values : -1 540,00 € HT)');
});

test('avenant, plus-value : nouvelle prestation dans un lot du devis et nouveau lot', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => {
    const ld = (a) => a.map((x, i) => ({ position: i, unite: x.u || 'u', quantite: x.q || 0, prix_unitaire: x.p || 0, titre: !!x.t, designation: x.l }));
    const dv = { id: 'd', numero: 'D-2026-001', lignes_document: ld([{ t: 1, l: 'Maçonnerie' }, { l: 'Béton de propreté', u: 'm²', q: 1, p: 14 }]) };
    const chaine = (data) => { const o = { select: () => o, eq: () => o, neq: () => o, order: () => Promise.resolve({ data }), maybeSingle: () => Promise.resolve({ data }) }; return o; };
    let n = 0;
    window.SB = { from: () => chaine(n++ === 0 ? dv : []) };
    CUR = { id: 'av', avDe: 'd', avN: 1 };
    L = [];
    ouvrirMoins(true);
  });
  const mo = page.locator('#mo');
  await expect(mo).toContainText('+ Prestation libre dans ce lot');
  // Une seule feuille : déduire ET ajouter, sans onglets
  await expect(mo.locator('[data-mom]')).toHaveCount(0);
  await mo.locator('[data-moi][data-sg="-"]').first().click();
  await mo.locator('[data-moi][data-sg="+"]').first().click();
  await expect(mo.locator('.mo-rec')).toContainText(/Plus-values \+14,00\s€ HT/);
  await expect(mo.locator('.mo-rec')).toContainText(/Moins-values −14,00\s€ HT/);
  await expect(mo.locator('[data-moi][data-sg="-"]').first()).toBeEnabled();
  await page.evaluate(() => { L = []; lines(); rendreMoins(); });
  await mo.locator('[data-mos="m:Maçonnerie"]').fill('parpaing 20');
  await mo.locator('[data-mopk]').first().click();
  await expect(mo.locator('.mo-aj')).toContainText('Nouvelles prestations ajoutées');
  await mo.locator('.mo-nl .lot-s', { hasText: 'Peinture' }).first().click();
  await expect(mo.locator('.mo-new')).toContainText('Nouveau lot de cet avenant');
  await mo.locator('.mo-new [data-mos]').fill('peinture');
  await mo.locator('.mo-new [data-mopk]').first().click();
  const L1 = await page.evaluate(() => L.map(l => (l.t ? '# ' : '') + l.l + (l.t ? '' : ' ' + l.q)));
  expect(L1[0]).toBe('# Plus-value — Maçonnerie');
  expect(L1[1]).toMatch(/parpaing.*20.* 1$/i);
  expect(L1[2]).toBe('# Peinture');
  expect(L1.length).toBe(4);
  await mo.locator('[data-mof="m:Maçonnerie"]').click();
  await page.fill('#mof_l', 'Reprise'); await page.fill('#mof_p', '12'); await mo.locator('[data-mofa="+"]').click();
  expect((await page.evaluate(() => L.map(l => l.l)))[2]).toBe('Reprise');
});

test('message « Ajouté dans … » : petit, sur une seule ligne même avec un long nom de lot', async ({ page }) => {
  await page.goto('/');
  for (const t of ['Ajouté dans « 1. Démolition »', 'Ajouté dans « 3. Plâtrerie, isolation et faux plafonds du rez-de-chaussée »']) {
    await page.evaluate((t) => toastDev(t), t);
    await expect(page.locator('#tdev')).toHaveClass(/on/);
    const r = await page.locator('#tdev').boundingBox();
    expect(r.height).toBeLessThan(36);
    expect(r.width).toBeLessThanOrEqual(320);
  }
});

test('case Chantier : « Nom du chantier », chantiers déjà créés proposés (ceux du client d’abord), nouveau nom possible', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bd_d', JSON.stringify([
    { type: 'Devis', num: 'D1', cli: 'Sonson', cha: 'Villa Sonson', terr: 0, L: [], ttc: 0 },
    { type: 'Devis', num: 'D2', cli: 'Mme Durand', cha: 'Résidence Les Palmiers', terr: 0, L: [], ttc: 0 },
    { type: 'Devis', num: 'D3', cli: 'Mme Durand', cha: 'résidence les palmiers', terr: 0, L: [], ttc: 0 }])));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  await page.evaluate(() => { document.querySelectorAll('body > section').forEach(x => x.hidden = true); $('v-espace').hidden = false; ongletEspace('doc'); });
  await expect(page.locator('#cha')).toHaveAttribute('placeholder', 'Nom du chantier');
  await expect(page.locator('#cha_l')).toBeHidden();
  await page.fill('#cli', 'Sonson');
  await page.click('#cha');
  await expect(page.locator('#cha_l [data-chn]')).toHaveCount(2);
  await expect(page.locator('#cha_l [data-chn]').first()).toContainText('Villa Sonson');
  await page.fill('#cha', 'palmi');
  await expect(page.locator('#cha_l [data-chn]')).toHaveCount(1);
  await page.locator('#cha_l [data-chn]').click();
  // même nom écrit deux fois (majuscules) : proposé une seule fois, orthographe la plus récente
  await expect(page.locator('#cha')).toHaveValue(/^résidence les palmiers$/i);
  await expect(page.locator('#cha_l')).toBeHidden();
  await expect(page.locator('#sheet')).toContainText(/résidence les palmiers/i);
  await page.click('#cha'); await page.fill('#cha', 'Case Bellevue');
  await expect(page.locator('#cha_l')).toContainText('Nouveau chantier : il sera créé à l’enregistrement');
  await expect(page.locator('#cha_l [data-chn]')).toHaveCount(0);
});

test('avoir sur le modèle de l’avenant : facture, devis, avoirs précédents, cet avoir, nouveau montant', async ({ page }) => {
  await page.goto('/#espace');
  const t = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = refAvoir({ origNum: 'F-2026-004', origDate: '2026-12-01', origDev: 'D-2026-002', origDevDate: '2026-11-20', origHt: 1000, origTtc: 1085, avoPrevHt: 100, avoPrevTtc: 108.5 }, { ht: 200, ttc: 217 }); return d.textContent.replace(/\s+/g, ' '); });
  expect(t).toContain('Avoir sur la facture n° F-2026-004 du 01/12/2026');
  expect(t).toContain('Selon devis n° D-2026-002 du 20/11/2026');
  expect(t).toMatch(/Montant de la facture : 1 000,00 € HT · avoirs précédents : −100,00 € HT · cet avoir : −200,00 € HT/);
  expect(t).toMatch(/Nouveau montant de la facture : 700,00 € HT \(759,50 € TTC\)/);
  const sans = await page.evaluate(() => refAvoir({ origNum: 'F-1' }, { ht: 10, ttc: 10 }));
  expect(sans).not.toContain('Nouveau montant');
});

test('mise à jour automatique : nouvelle version détectée, bandeau « Actualiser » qui recharge la page', async ({ page }) => {
  await page.goto('/');
  // Même version : rien
  expect(await page.evaluate(() => verifierVersion())).toBe(false);
  await expect(page.locator('#maj')).toHaveCount(0);
  // index.html annonce un autre numéro : bandeau
  await page.route(/index\.html\?maj=/, r => r.fulfill({ contentType: 'text/html', body: '<script src="js/appli.js?v=29991231Z9"></script>' }));
  expect(await page.evaluate(() => verifierVersion())).toBe(true);
  await expect(page.locator('#maj')).toBeVisible();
  await expect(page.locator('#maj')).toContainText('Nouvelle version');
  // « × » : plus tard
  await page.click('#maj_x'); await expect(page.locator('#maj')).toHaveCount(0);
  // « Actualiser » recharge la page
  await page.evaluate(() => { MAJ_DISPO = false; window.__avant = 1; return verifierVersion(); });
  await Promise.all([page.waitForEvent('load'), page.click('#maj_go')]);
  expect(await page.evaluate(() => window.__avant)).toBeUndefined();
});

test('ouverture de l’application avec une session : « Mon accueil », même installée avec #espace ; un rechargement garde la page', async ({ page }) => {
  await page.route(/supabase\.co/, r => r.abort());
  await page.addInitScript(() => { if (!localStorage.getItem('sb-mojkugqpxlkkirxkmxcx-auth-token')) localStorage.setItem('sb-mojkugqpxlkkirxkmxcx-auth-token', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: 1, user: { id: 'u', user_metadata: {} } })); });
  await page.goto('/#espace');
  await expect(page).toHaveURL(/\/#accueil$/);
  await page.evaluate(() => history.replaceState(null, '', '/#espace'));
  await page.reload();
  await expect(page).toHaveURL(/\/#espace$/);
});
test('ouverture de l’application, particulier : « Mes annonces »', async ({ page }) => {
  await page.route(/supabase\.co/, r => r.abort());
  await page.addInitScript(() => localStorage.setItem('sb-mojkugqpxlkkirxkmxcx-auth-token', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: 1, user: { id: 'u', user_metadata: { type: 'particulier' } } })));
  await page.goto('/');
  await expect(page).toHaveURL(/\/#annonces$/);
});
test('application installée revenue après 10 minutes : « Mon accueil » ; après 1 minute : même page', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); let v = 'visible'; Object.defineProperty(document, 'visibilityState', { get: () => v }); window.__vis = x => { v = x; document.dispatchEvent(new Event('visibilitychange')); }; });
  await page.goto('/#faq');
  await page.evaluate(async () => { await SB.auth.getSession(); await new Promise(r => setTimeout(r, 300)); S = { user: { user_metadata: {} } }; });
  const retour = ms => page.evaluate(ms => { S = S || { user: { user_metadata: {} } }; __vis('hidden'); CACHE_LE -= ms; __vis('visible'); }, ms);
  await retour(60_000);
  await expect(page).toHaveURL(/#faq$/);
  await retour(11 * 60_000);
  await expect(page).toHaveURL(/#accueil$/);
});
test('ouverture avec une session, entreprise pas encore chargée : « Mon accueil » en chargement, jamais la présentation', async ({ page }) => {
  await page.route(/supabase\.co/, r => r.abort());
  await page.addInitScript(() => localStorage.setItem('sb-mojkugqpxlkkirxkmxcx-auth-token', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: 1, user: { id: 'u', user_metadata: {} } })));
  await page.goto('/');
  await expect(page).toHaveURL(/#accueil$/);
  await expect(page.locator('#acc_pub')).toBeHidden();
  await expect(page.locator('#acc_moi')).toBeVisible();
  await expect(page.locator('#am_b')).toContainText('Chargement de votre accueil');
  // Sans session : la présentation
  await page.evaluate(() => { localStorage.clear(); S = null; route(); });
  await expect(page.locator('#acc_pub h1')).toBeVisible();
  await expect(page.locator('#acc_moi')).toBeHidden();
});
test('FAQ « Que peut faire Kazdom ? » : mène à la présentation', async ({ page }) => {
  await page.goto('/#faq');
  await page.click('#faq_pres summary');
  await page.click('#faq_pres a[href="#presentation"]');
  await expect(page).toHaveURL(/#presentation$/);
  await expect(page.locator('#acc_pub h1')).toBeVisible();
});

test('« Publier une annonce » en évidence : présentation, Marchés, raccourci et carte « Mes annonces » de Mon accueil', async ({ page }) => {
  await page.goto('/'); await pret(page);
  await expect(page.locator('#acc_part')).toBeVisible();
  await expect(page.locator('#h_part2')).toHaveAttribute('href', '#particulier');
  await page.evaluate(() => {
    const fin = new Date(Date.now() + 864e5).toISOString();
    S = { user: { id: 'u', user_metadata: {} } }; window.E = { id: 'e', nom: 'Bati Test' };
    AMAN = [{ id: 'a1', titre: 'Pose de carrelage', commune: 'Schoelcher', territoire: 'martinique', statut: 'publie', date_limite: fin }, { id: 'a2', titre: 'Annonce finie', statut: 'clos', date_limite: fin }];
    AMIN = [{ marche_id: 'a1' }, { marche_id: 'a1' }];
    CVL = [{ marche_id: 'a1', entreprise_id: 'x', role: 'auteur', titre: 'Pose de carrelage', interlocuteur: 'X', non_lus: 1, dernier_message_le: fin }];
    document.getElementById('acc_pub').hidden = true; document.getElementById('acc_moi').hidden = false; majBadgesConv();
  });
  await expect(page.locator('.am-pub')).toBeVisible();
  await expect(page.locator('#am_an .am-ch')).toHaveCount(1);
  await expect(page.locator('#am_an')).toContainText('2 entreprises intéressées');
  await expect(page.locator('#am_an')).toContainText('1 nouveau message');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 390)).toBe(true);
  await page.evaluate(() => { AMAN = []; dessinerAnnoncesAcc(); });
  await expect(page.locator('#am_an_c')).toBeHidden();
  await expect(page.locator('#m_pub a')).toHaveCount(2);
});

test('annonces privées pour toutes les formules : Essentiel voit les privés, marchés publics à partir de Pro', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const voir = (fo, ty) => page.evaluate(async ([fo, ty]) => {
    S = { user: { id: 'u' } }; window.E = { id: 'e', nom: 'X' }; AB = true; FO = fo; ABO = { formule: fo, statut: 'actif' };
    window.TYPES_LUS = [];
    SB.from = t => { const q = { eq: (c, v) => { if (t == 'marches' && c == 'type') TYPES_LUS.push(v); return q; }, then: ok => ok({ data: t == 'marches' ? [{ id: 'a', type: 'prive', titre: 'Pose de carrelage', commune: 'Schoelcher', publie_par: 'autre' }] : [] }) };
      ['select', 'order', 'limit', 'contains', 'or'].forEach(k => { q[k] = () => q; }); return q; };
    document.getElementById('m_t').value = 'tous'; document.getElementById('m_ty').value = ty; await marches();
    return { types: TYPES_LUS, texte: document.getElementById('m_l').textContent };
  }, [fo, ty]);
  const tous = await voir('essentiel', '');
  expect(tous.types).toEqual(['prive']);
  expect(tous.texte).toContain('Pose de carrelage'); expect(tous.texte).toContain('Je suis intéressé'); expect(tous.texte).toContain('Choisir la formule Pro');
  expect((await voir('essentiel', 'prive')).texte).not.toContain('Choisir la formule');
  const pub = await voir('essentiel', 'public'); expect(pub.types).toEqual([]); expect(pub.texte).toContain('formules Pro et Équipe');
  // Pro voit aussi les marchés publics (choix de l'utilisateur, 23/12/2026)
  const pro = await voir('pro', ''); expect(pro.types).toEqual([]); expect(pro.texte).not.toContain('Choisir la formule');
  expect((await voir('pro', 'public')).types).toEqual(['public']);
  const eq = await voir('equipe', ''); expect(eq.types).toEqual([]); expect(eq.texte).not.toContain('Choisir la formule');
});

test('alertes : le territoire s’affiche avec sa majuscule, même pour une ancienne alerte', async ({ page }) => {
  await page.goto('/'); await pret(page);
  expect(await page.evaluate(() => ['guyane · Peinture', 'saint martin', 'Martinique · Plomberie', 'Peinture · école'].map(nomAlerte))).toEqual(['Guyane · Peinture', 'Saint-Martin', 'Martinique · Plomberie', 'Peinture · école']);
});

test('alertes : la note « annonces privées » s’affiche en Essentiel et Pro, pas en Équipe', async ({ page }) => {
  await page.goto('/'); await pret(page);
  for (const [fo, cachee] of [['essentiel', false], ['pro', false], ['equipe', true]]) {
    expect(await page.evaluate(async fo => { window.E = { id: 'e' }; AB = true; FO = fo;
      SB.from = () => { const q = { then: ok => ok({ data: [] }) }; ['select', 'eq', 'order'].forEach(k => { q[k] = () => q; }); return q; };
      await alertes(); return document.getElementById('a_n').hidden; }, fo)).toBe(cachee);
  }
});

test('formules : tarifs, comparatif, PDF en Essentiel, 2 personnes en Pro', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const plan = n => page.locator('.plans .plan', { hasText: n }).first();
  await expect(plan('Essentiel')).toContainText('10 devis par mois, factures et avoirs illimités');
  await expect(page.locator('.plans .plan').nth(1)).toContainText('2 utilisateurs');
  await page.click('#cmp_p summary');
  await expect(page.locator('#cmp_p tbody tr')).toHaveCount(11);
  await expect(page.locator('#cmp_p tbody tr').last()).toHaveText('Utilisateurs125');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // PDF et envoi : toutes les formules avec un accès actif ; accès terminé : renvoi vers les formules
  const pdf = (ab, fo) => page.evaluate(([ab, fo]) => { AB = ab; FO = fo; ABO = { formule: fo }; DVF = { type: 'devis', statut: 'brouillon' }; preparerPartage();
    return [document.getElementById('dv_p').hidden, document.getElementById('dv_pro').hidden]; }, [ab, fo]);
  for (const fo of ['essentiel', 'pro', 'equipe']) expect(await pdf(true, fo)).toEqual([false, true]);
  expect(await pdf(false, 'essentiel')).toEqual([true, false]);
  // Équipe : 1, 2 ou 5 personnes selon la formule
  const eq = (fo, m) => page.evaluate(async ([fo, m]) => { window.E = { id: 'e', nom: 'X' }; AB = true; FO = fo; ROLE = 'proprietaire';
    SB.rpc = async () => ({ data: m }); SB.from = () => { const q = { then: ok => ok({ data: [] }) }; ['select', 'eq', 'is', 'gt', 'order'].forEach(k => { q[k] = () => q; }); return q; };
    await equipeRendu(); return document.getElementById('eq').textContent; }, [fo, m]);
  const P = { user_id: '1', role: 'proprietaire', email: 'p@x.fr', nom: 'Patron', acces: true }, A = { user_id: '2', role: 'membre', email: 'a@x.fr', nom: 'Ana', acces: true }, B = { user_id: '3', role: 'membre', email: 'b@x.fr', nom: 'Bob', acces: false };
  expect(await eq('essentiel', [P])).toContain('2 personnes avec la formule Pro');
  expect(await eq('pro', [P])).toContain('Inviter un employé');
  const plein = await eq('pro', [P, A]); expect(plein).toContain('sur 2'); expect(plein).toContain('passez à la formule Équipe'); expect(plein).not.toContain('Inviter');
  expect(await eq('pro', [P, A, B])).toContain('accès en pause');
  expect(await eq('equipe', [P, A, { ...B, acces: true }])).toContain('Inviter un employé');
});

test('dossier de réponse : étapes repliables, dépôt avant « si vous êtes retenu », étapes ouvertes gardées', async ({ page }) => {
  await page.goto('/#marches');
  await page.evaluate(() => {
    const P = (code, categorie, position, o) => ({ id: code, code, categorie, position, libelle: 'Pièce ' + code, aide: 'Aide ' + code, obligatoire: true, fait: false, ...o });
    window.PIECES = [P('dc1', '1. Candidature', 0, { url_aide: 'https://www.economie.gouv.fr/x' }), P('kbis', '1. Candidature', 1, { obligatoire: false }), P('prix', '2. Offre', 2), P('urssaf', '3. Si vous êtes retenu', 3, { url_aide: 'https://www.urssaf.fr' }), P('conges', '3. Si vous êtes retenu', 4, { obligatoire: false, url_aide: 'https://congesbtp-ag.fr/' }), P('depot', '4. Dépôt', 5, { fichier_path: 'a/b', fichier_nom: 'un-fichier-au-nom-vraiment-tres-long-pour-le-telephone.pdf' })];
    SB.from = () => { const q = { then: ok => ok({ data: null }) }; ['select', 'eq', 'update'].forEach(k => { q[k] = () => q; });
      q.maybeSingle = async () => ({ data: { id: 'd', statut: 'en_cours', marches: { titre: 'Rénovation de la mairie', acheteur: 'Commune', url: 'https://www.boamp.fr/x', url_dce: 'https://www.achatpublic.com/dce?id=1', url_depot: 'https://www.achatpublic.com', date_limite: new Date(Date.now() + 3 * 864e5 + 36e5).toISOString() }, dossier_pieces: PIECES } }); return q; };
    window.route = () => {}; // la fin du chargement ne doit pas remplacer la page simulée
    DID = 'd'; ['accueil', 'marches', 'connexion'].forEach(k => { const v = document.getElementById('v-' + k); if (v) v.hidden = true; }); document.getElementById('v-dossier').hidden = false;
    return ouvrirDossier();
  });
  await expect(page.locator('#d_c .ds-st b')).toHaveText(['Candidature', 'Offre', 'Dépôt', 'Si vous êtes retenu']);
  // En arrivant, les étapes sont toutes fermées ; on touche pour ouvrir
  await expect(page.locator('#d_c .ds-e[open]')).toHaveCount(0);
  await page.click('#d_c [data-et="Candidature"] summary');
  await expect(page.locator('#d_c [data-et="Candidature"]')).toHaveAttribute('open', '');
  await expect(page.locator('#d_c .ds-c .al')).toContainText('3 jours restants');
  // Dossier de l'acheteur : lien direct, site seul, ou avis officiel
  await expect(page.locator('#d_c .ds-dce > a')).toHaveText('Récupérer les documents');
  await expect(page.locator('#d_c .ds-dce > a')).toHaveAttribute('href', 'https://www.achatpublic.com/dce?id=1');
  await expect(page.locator('#d_c [data-et="Offre"] .ds-a a')).toHaveAttribute('href', 'https://www.achatpublic.com/dce?id=1');
  await expect(page.locator('#d_c [data-et="Dépôt"] .ds-a a').first()).toHaveAttribute('href', 'https://www.achatpublic.com');
  expect(await page.evaluate(() => [{ url_depot: 'https://a.fr' }, { url_dce: 'https://a.fr/', url: 'https://b.fr' }, { url: 'https://b.fr' }, { url_dce: 'javascript:alert(1)' }].map(m => { const d = document.createElement('div'); d.innerHTML = carteDce(m); const a = d.querySelector('a'); return a ? a.textContent + ' ' + a.getAttribute('href') : ''; })))
    .toEqual(['Ouvrir le site de l’acheteur https://a.fr', 'Ouvrir le site de l’acheteur https://a.fr/', 'Chercher le lien dans l’avis officiel https://b.fr', '']);
  await page.click('#d_c [data-et="Dépôt"] summary');
  await page.locator('#d_c [data-f="0"]').check();
  await expect(page.locator('#d_c .ds-c')).toContainText('1 sur 4');
  await expect(page.locator('#d_c .ds-e.fini')).toHaveCount(1);
  await expect(page.locator('#d_c details[open]')).toHaveCount(2);
  await expect(page.locator('#d_c [data-et="Dépôt"]')).toContainText('📎 un-fichier');
  await expect(page.locator('#d_c [data-et="Si vous êtes retenu"]')).toContainText('Aller sur urssaf.fr');
  // Certificat congés payés : facultatif, il ne compte pas dans les pièces prêtes
  await expect(page.locator('#d_c [data-et="Si vous êtes retenu"] a[href="https://congesbtp-ag.fr/"]')).toHaveText('Aller sur congesbtp-ag.fr ↗');
  expect(await page.evaluate(() => formSalarie(null))).toContain('caisse des congés payés du BTP');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('mémoire technique : faits connus remplis, phrases à compléter, PDF refusé s’il reste des […], reprise du dernier', async ({ page }) => {
  await page.goto('/'); await pret(page);
  await page.evaluate(async () => {
    window.route = () => {}; window.MAJ = [];
    window.ANC = null;
    SB.from = () => { const q = {}; ['select', 'eq', 'neq', 'not', 'order', 'limit'].forEach(k => { q[k] = () => q; }); q.update = o => { MAJ.push(o); return q; }; q.then = ok => ok({ data: ANC ? [{ memoire: ANC }] : [], error: null }); return q; };
    E = { id: 'e', nom: 'SARL <b>Test</b>', siret: '12345678900011', dechets_collecte: 'Déchetterie de Kourou' };
    OPS = { ok: true, deps: [], ch: [{ id: 'c1', nom: 'Villa Test', commune: 'Kourou' }], sal: [{ nom: 'A Nepaslire', poste: 'Maçon' }, { nom: 'B', poste: 'Maçon' }, { nom: 'C', poste: 'Peintre', actif: false }] };
    DS = { id: 'd', statut: 'en_cours', memoire: null, marches: { titre: 'Rénovation de la mairie', acheteur: 'Commune' } }; PC = [{ id: 'p', code: 'memoire', categorie: '2. Offre', libelle: 'Mémoire technique', obligatoire: true }];
    await ouvrirMemoire();
  });
  await expect(page.locator('#mt .mt-s')).toHaveCount(10);
  await expect(page.locator('#mt_ent')).toHaveValue(/SARL <b>Test<\/b>\nSIRET.*12345678900011/);
  await expect(page.locator('#mt_hum')).toHaveValue(/- Maçon.*2$/);
  expect(await page.locator('#mt_hum').inputValue()).not.toMatch(/Nepaslire|Peintre/);
  await expect(page.locator('#mt_env')).toHaveValue(/Déchetterie de Kourou/);
  await expect(page.locator('#mt_e_ent')).toHaveText('à enrichir');
  await page.locator('.mt-s', { has: page.locator('#mt_ref') }).locator('summary').click();
  await page.click('[data-mc="c1"]');
  await expect(page.locator('#mt_ref')).toHaveValue(/Villa Test \(Kourou\)/);
  await expect(page.locator('#mt_e_ref')).toHaveText('à compléter');
  await page.click('[data-mt="pdf"]');
  await expect(page.locator('#mt_r')).toContainText('Références de chantiers similaires');
  await page.fill('#mt_ref', '- Villa Test, 2026'); await page.fill('#mt_meth', 'Première étape\n- pose');
  await expect(page.locator('#mt_e_ref')).toHaveText('✓');
  await expect(page.locator('#mt_m')).toHaveText('Enregistré ✓');
  expect(await page.evaluate(() => MAJ.at(-1).memoire.ref)).toBe('- Villa Test, 2026');
  const h = await page.evaluate(() => mtHtml());
  expect(h).toContain('SARL &lt;b&gt;Test'); expect(h).toContain('• pose'); expect(h).not.toContain('Planning et délais');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Nouveau dossier : parties « entreprise » reprises, parties du chantier neuves
  await page.evaluate(async () => { await fermerMemoire(); ANC = { ref: 'Ancienne référence', meth: 'Ancienne méthode' }; DS = { ...DS, id: 'd2', memoire: null }; await ouvrirMemoire(); });
  await expect(page.locator('#mt_ref')).toHaveValue('Ancienne référence');
  await expect(page.locator('#mt_meth')).toHaveValue('');
  await page.click('[data-mt="x"]');
  await expect(page.locator('#mt')).toBeHidden();
});

test('dépôt : heure limite, pièces sans fichier, ZIP bien rangé, offre déposée', async ({ page }) => {
  await page.goto('/'); await pret(page);
  const r = await page.evaluate(async () => {
    window.route = () => {}; document.querySelectorAll('section[id^="v-"]').forEach(v => { v.hidden = v.id != 'v-dossier'; });
    const T = { 'e/a': 'contenu dc1', 'e/b': 'prix é' };
    Object.defineProperty(SB, 'storage', { value: { from: () => ({ download: async k => ({ data: new Blob([T[k]]), error: null }) }) } });
    DS = { id: 'd', statut: 'en_cours', marches: { titre: 'Réno. mairie', territoire: 'martinique', date_limite: new Date(Date.now() + 10 * 864e5 + 36e5).toISOString(), url_depot: 'https://www.achatpublic.com' } };
    PC = [['dc1', '1. Candidature', 'e/a', 'Mon DC1.PDF'], ['assur', '1. Candidature'], ['prix', '2. Offre', 'e/b', 'tableau.xlsx'], ['urssaf', '3. Si vous êtes retenu', 'e/x', 'u.pdf'], ['depot', '4. Dépôt']].map((x, i) => ({ id: x[0], code: x[0], categorie: x[1], libelle: 'Pièce ' + x[0], position: i, obligatoire: true, fait: false, fichier_path: x[2] || null, fichier_nom: x[3] || null })).sort((a, b) => rangEt(a.categorie) - rangEt(b.categorie));
    DSO = { 'Dépôt': 1 }; rendu();
    const lim = (a, d, t) => { const l = limiteDepot({ limite_avis: a, date_limite: d, territoire: t }, Date.parse('2027-01-10T12:00:00Z')); return l.r + ' / ' + l.t.replace(/\s/g, ' ') + (/ne dit pas/.test(l.n) ? ' ?' : ''); };
    return [lim('2027-01-15T12:00:00', '2027-01-15T11:00:00Z', 'guadeloupe'), lim('2027-01-15T12:00:00-04:00', '2027-01-15T16:00:00Z', 'martinique'), lim(null, '2027-01-11T10:00:00Z', 'guyane'), lim('2027-01-10T12:00:00+01:00', '2027-01-10T11:00:00Z', 'guyane')];
  });
  expect(r).toEqual(['Il reste 4 jours / Avant le 15/01/2027 à 12 h 00. ?', 'Il reste 5 jours / Avant le 15/01/2027 à 12 h 00 en Martinique, 17 h 00 à Paris.', 'Il reste 22 heures / Avant le 11/01/2027.', 'Délai dépassé / Avant le 10/01/2027 à 08 h 00 en Guyane, 12 h 00 à Paris.']);
  await expect(page.locator('.dp-c')).toContainText('Il reste 10 jours');
  await expect(page.locator('.dp-m li')).toHaveText(['Pièce assur']);
  // Bouton visible même quand toutes les étapes sont fermées ; sans fichier, il explique quoi faire
  await page.evaluate(() => { DSO = {}; rendu(); });
  await expect(page.locator('#d_c .ds-e[open]')).toHaveCount(0);
  await expect(page.locator('.dp-z')).toContainText('2 fichiers joints');
  await page.evaluate(() => { window.SP = PC; PC = PC.map(p => ({ ...p, fichier_path: null })); rendu(); });
  await expect(page.locator('[data-dpz]')).toBeDisabled(); await expect(page.locator('.dp-z')).toContainText('touchez 📎');
  await page.evaluate(() => { PC = SP; rendu(); });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-dpz]')]);
  expect(dl.suggestedFilename()).toBe('Dossier-Reno-mairie.zip');
  const f = await dl.path(), py = require('child_process').execFileSync('python3', ['-c', 'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({n:z.read(n).decode() for n in z.namelist()}))', f]).toString();
  expect(JSON.parse(py)).toEqual({ '1-Candidature/01-DC1.pdf': 'contenu dc1', '2-Offre/01-Prix.xlsx': 'prix é' });
  await expect(page.locator('#dp_n')).toContainText('Dossier téléchargé ✓');
  // Et maintenant ? : 3 actions, mention d'un fichier ajouté depuis, puis offre déposée avec l'accusé
  await expect(page.locator('.dp-et li > b')).toHaveText(['Ouvrez le ZIP', 'Déposez votre offre', 'Joignez l’accusé de réception']);
  await expect(page.locator('.dp-et a')).toHaveAttribute('href', 'https://www.achatpublic.com');
  await expect(page.locator('.dp-et .dp-l')).toContainText('Il reste 10 jours');
  await expect(page.locator('.dp-z')).not.toContainText('⚠️');
  expect(await page.evaluate(() => { const p = PC.find(x => x.code == 'assur'); p.fichier_path = 'e/d/assur-' + (Date.now() + 5000) + '-a.pdf'; rendu(); const t = document.querySelector('.dp-z').textContent; p.fichier_path = null; rendu(); return t; })).toContain('téléchargez à nouveau avant de déposer');
  await page.click('[data-dpo]'); await expect(page.locator('.dp-g ol')).toBeVisible(); await expect(page.locator('.dp-g li')).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => { DS.statut = 'depose'; rendu(); });
  await expect(page.locator('.dp-m')).toHaveText('✅ Offre déposée'); await expect(page.locator('.dp-z h2')).toHaveText('✅ Offre déposée'); await expect(page.locator('.dp-et')).toHaveCount(0); await expect(page.locator('.dp-z .dp-j')).toHaveCount(1); await expect(page.locator('.dp-g')).toHaveCount(0);
});

test('dossier : fin de connexion sans second chargement (la case cochée reste cochée)', async ({ page }) => {
  await page.goto('/'); await pret(page);
  expect(await page.evaluate(async () => {
    window.route = () => {}; let n = 0; const vus = [];
    SB.from = () => { const q = {}; ['select', 'eq'].forEach(k => { q[k] = () => q; }); q.maybeSingle = async () => { n++; await new Promise(r => setTimeout(r, 50)); return { data: { id: DID, statut: 'en_cours', marches: { titre: 'M' }, dossier_pieces: [{ id: 'p', code: 'dc1', categorie: '1. Candidature', libelle: 'DC1', obligatoire: true, position: 0, fait: false }] }, error: null }; }; return q; };
    E = { id: 'e' }; DID = 'd1';
    await Promise.all([ouvrirDossier(), ouvrirDossier(1)]); vus.push(n);          // en même temps : un seul
    PC[0].fait = true; await ouvrirDossier(1); vus.push(n, PC[0].fait);           // déjà affiché : rien ne change
    await ouvrirDossier(); vus.push(n);                                           // on revient sur la page : rechargé
    DID = 'd1'; const a = ouvrirDossier(); DID = 'd2'; await Promise.all([a, ouvrirDossier()]); vus.push(n, DS.id); // autre dossier : le dernier gagne
    E = { id: 'autre' }; await ouvrirDossier(1); vus.push(n);                     // autre entreprise : rechargé
    return vus;
  })).toEqual([1, 1, true, 2, 4, 'd2', 5]);
});

test('marchés : rien avant le choix du territoire, choix gardé au retour d’un dossier, dossiers en haut', async ({ page }) => {
  await page.goto('/'); await pret(page);
  await page.evaluate(() => {
    window.route = () => {}; window.LUS = []; E = { id: 'e' }; S = { user: { id: 'u' } }; AB = true; FO = 'equipe'; ABO = { formule: 'equipe', statut: 'actif' };
    const D = [['d1', 'depose'], ['d2', 'en_cours'], ['d3', 'en_cours'], ['d4', 'en_cours']].map(x => ({ id: x[0], statut: x[1], marches: { titre: 'Dossier ' + x[0], date_limite: '2027-01-29T11:00:00Z' }, dossier_pieces: [{ obligatoire: true, fait: true }] }));
    SB.from = t => { let te = '', liste = false; const q = { eq: (c, v) => { if (c == 'territoire') te = v; if (t == 'marches' && c == 'statut' && v == 'publie') liste = true; return q; }, then: ok => { if (liste) LUS.push(te); ok({ data: t == 'dossiers' ? D : t == 'marches' ? [{ id: 'a', type: 'public', titre: 'École ' + te, territoire: te || 'guyane' }] : [], error: null }); } };
      ['select', 'order', 'limit', 'contains', 'or'].forEach(k => { q[k] = () => q; }); return q; };
    document.querySelectorAll('section[id^="v-"]').forEach(v => { v.hidden = v.id != 'v-marches'; });
    history.replaceState(null, '', '#accueil'); location.hash = '#marches'; dossiers();
  });
  await expect(page.locator('#m_l')).toContainText('Choisissez votre territoire');
  await expect(page.locator('#m_tabs .on')).toHaveCount(0);
  await page.click('#m_tabs [data-ty="public"]'); await expect(page.locator('#m_l .item')).toHaveCount(0);
  expect(await page.evaluate(() => LUS)).toEqual([]);
  await page.selectOption('#m_t', 'martinique'); await expect(page.locator('#m_l .item')).toContainText('École martinique');
  expect(await page.evaluate(() => LUS)).toEqual(['martinique']);
  await expect(page.locator('#m_l .item')).toContainText('Martinique');
  // Dossiers : première carte de la page, en cours d'abord, 3 puis tous
  expect(await page.evaluate(() => document.querySelector('#v-marches .card').id)).toBe('ds_c');
  await expect(page.locator('#ds_l b')).toHaveText(['Dossier d2', 'Dossier d3', 'Dossier d4']);
  await page.click('[data-dt]'); await expect(page.locator('#ds_l b')).toHaveCount(4);
  await page.evaluate(() => { DSL = []; listeDossiers(); }); await expect(page.locator('#ds_c')).toBeHidden();
  const aller = h => page.evaluate(h => new Promise(ok => { addEventListener('hashchange', () => setTimeout(ok, 0), { once: true }); location.hash = h; }), h);
  await aller('#dossier'); await aller('#marches'); await expect(page.locator('#m_t')).toHaveValue('martinique');
  await aller('#espace'); await aller('#marches'); await expect(page.locator('#m_t')).toHaveValue('');
  await expect(page.locator('#m_l')).toContainText('Choisissez votre territoire'); await expect(page.locator('#m_tabs .on')).toHaveCount(0);
});

test('dossier complet sur téléphone : explication par appareil, fichiers enregistrés sans ZIP', async ({ page }) => {
  await page.goto('/'); await pret(page);
  await page.evaluate(() => {
    window.route = () => {}; document.querySelectorAll('section[id^="v-"]').forEach(v => { v.hidden = v.id != 'v-dossier'; });
    window.PARTS = []; window.LECT = 0; window.ERR = 'NotAllowedError';
    navigator.canShare = o => !!o.files.length; navigator.share = async o => { if (ERR) { const e = new Error('x'); e.name = ERR; throw e; } PARTS.push(o.files.map(f => f.name + '|' + f.type)); };
    Object.defineProperty(SB, 'storage', { value: { from: () => ({ download: async () => { LECT++; return { data: new Blob(['x']), error: null }; } }) } });
    SB.from = () => { const q = { then: ok => ok({ error: null }) }; q.update = () => q; q.eq = () => q; return q; };
    DS = { id: 'd', statut: 'en_cours', marches: { titre: 'M' } };
    PC = [['dc1', '1. Candidature', 'e/a', 'a.pdf'], ['prix', '2. Offre', 'e/b', 'b.xlsx'], ['depot', '4. Dépôt']].map((x, i) => ({ id: x[0], code: x[0], categorie: x[1], libelle: x[0], position: i, obligatoire: true, fait: false, fichier_path: x[2] || null, fichier_nom: x[3] || null }));
    DSO = {}; rendu();
  });
  const b = page.locator('[data-dps]');
  await b.click(); await expect(b).toContainText('touchez pour enregistrer');           // menu refusé : fichiers gardés prêts
  await page.evaluate(() => { ERR = 'AbortError'; }); await b.click(); await expect(page.locator('#dp_n')).toHaveText('Enregistrement annulé.');
  await expect(page.locator('.dp-et')).toHaveCount(0);
  await page.evaluate(() => { ERR = null; }); await b.click(); await expect(page.locator('#dp_n')).toHaveText('2 fichiers transmis ✓');
  expect(await page.evaluate(() => [LECT, PARTS])).toEqual([2, [['Candidature-01-DC1.pdf|application/pdf', 'Offre-01-Prix.xlsx|application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']]]);
  await expect(page.locator('.dp-et li').first()).toContainText('Touchez le ZIP une fois');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Android, puis ordinateur (pas de bouton)
  for (const [ua, txt, n] of [['Mozilla/5.0 (Linux; Android 15)', 'Extraire', 1], ['Mozilla/5.0 (Windows NT 10.0)', 'double-cliquez', 0]]) {
    await page.evaluate(ua => { Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true }); Object.defineProperty(navigator, 'platform', { value: 'x', configurable: true }); rendu(); }, ua);
    await expect(page.locator('.dp-et li').first()).toContainText(txt); await expect(b).toHaveCount(n);
  }
});

test('inscriptions fermées : bandeau, « Ouverture prochaine », pas de formulaire, connexion possible', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('kz_ouvert'));
  await page.goto('/'); await pret(page);
  await expect(page.locator('#ouv_b')).toContainText('Kazdom ouvre bientôt');
  for (const id of ['#h_cta', '#h_part', '#h_part2']) await expect(page.locator(id), id).toHaveText('Ouverture prochaine');
  await expect(page.locator('[data-pl]')).toHaveText(Array(3).fill('Ouverture prochaine'));
  let demandes = 0;
  await page.route(/auth\/v1\/signup/, r => { demandes++; return r.abort(); });
  for (const h of ['#inscription', '#particulier']) {
    await page.goto('/' + h);
    await expect(page.locator('#c_fer')).toBeVisible();
    for (const id of ['#c_up', '#c_nom', '#c_mail', '#c_pw', '#c_cgu', '#c_in']) await expect(page.locator(id), h + ' ' + id).toBeHidden();
  }
  await page.evaluate(() => $('c_up').onclick());
  expect(demandes).toBe(0);
  await page.click('#c_mode [data-m="in"]');
  for (const id of ['#c_mail', '#c_pw', '#c_in']) await expect(page.locator(id), id).toBeVisible();
  await expect(page.locator('#c_fer')).toBeHidden();
  // Connecté : tout redevient normal
  await page.evaluate(() => { S = { user: { user_metadata: {} } }; accueilEtat(); });
  expect(await page.evaluate(() => $('ouv_b').hidden)).toBe(true);
  expect(await page.evaluate(() => $('h_part').textContent)).toBe('Publier une annonce gratuite');
});

test('accueil : les parties apparaissent en descendant, et tout est affiché en bas de page', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.ap').count()).toBeGreaterThan(10);
  await expect(page.locator('.hero .ap')).toHaveCount(0);
  const op = () => page.evaluate(() => +getComputedStyle(document.querySelector('.plan')).opacity);
  expect(await op()).toBe(0);
  await page.evaluate(() => document.querySelector('.plan').scrollIntoView({ block: 'center' }));
  await expect.poll(op).toBe(1);
  // Ce qui a été sauté au-dessus et tout le bas de page : rien ne reste caché
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.ap')).toHaveCount(0);
  // « Réduire les animations » : tout est là tout de suite
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?r'); await expect(page.locator('.ap')).toHaveCount(0);
});

test('formules : les trois boutons ont le même aspect', async ({ page }) => {
  await page.goto('/');
  const l = await page.locator('[data-pl]').evaluateAll(b => b.map(x => { const c = getComputedStyle(x); return [c.backgroundColor, c.color, c.borderTopColor].join('|'); }));
  expect(l).toHaveLength(3); expect(new Set(l).size).toBe(1);
});

test('formules : étiquette « Recommandé » sur Pro seulement, entière et lisible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.pl-r')).toHaveCount(1);
  await expect(page.locator('.plan.hl .pl-r')).toHaveText('Recommandé');
  for (const w of [340, 390, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    const d = await page.evaluate(() => { const r = document.querySelector('.pl-r').getBoundingClientRect(), h = document.querySelector('.plan.hl h3').getBoundingClientRect(), p = document.querySelector('.plan').getBoundingClientRect(); return { titre: h.top - r.bottom, carte: p.right <= r.left || r.top >= p.bottom }; });
    expect(d.titre, 'titre à ' + w).toBeGreaterThan(0); expect(d.carte, 'carte voisine à ' + w).toBe(true);
  }
});

test('accueil : la flèche apparaît en descendant, remonte en haut et ne couvre pas le pied de page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#haut')).toBeHidden();
  // En descendant : cachée ; dès qu'on remonte un peu : visible
  await page.evaluate(() => scrollTo(0, innerHeight * 2.5)); await page.waitForTimeout(400);
  await expect(page.locator('#haut')).toBeHidden();
  await page.evaluate(() => scrollBy(0, -200));
  await expect(page.locator('#haut')).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('#haut')).toBeVisible();
  await expect(page.locator('.ap')).toHaveCount(0);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const libre = await page.evaluate(() => { const h = $('haut').getBoundingClientRect(); return [...document.querySelectorAll('#v-accueil footer a')].every(a => [...a.getClientRects()].every(r => r.right <= h.left || r.bottom <= h.top || r.left >= h.right)); });
  expect(libre).toBe(true);
  await page.click('#haut');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('#haut')).toBeHidden();
  await page.goto('/#faq'); await expect(page.locator('#haut')).toBeHidden();
});

test('formules sur téléphone : les trois tiennent sur un écran, « Détails » ouvre la liste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const w of [340, 390]) {
    await page.setViewportSize({ width: w, height: 660 });
    await page.goto('/?w=' + w);
    const h = await page.evaluate(() => { const p = [...document.querySelectorAll('.plan')]; return p[2].getBoundingClientRect().bottom - document.querySelector('.pl-r').getBoundingClientRect().top + p[0].getBoundingClientRect().height + 20; });
    expect(h, 'hauteur des trois cartes à ' + w).toBeLessThan(560);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await expect(page.locator('#pl_pro')).toBeHidden();
  await page.click('.plan.hl .pl-d');
  await expect(page.locator('#pl_pro')).toBeVisible(); await expect(page.locator('#pl_equipe')).toBeHidden();
  await expect(page.locator('.plan.hl .pl-d')).toContainText('Masquer');
  await expect(page.locator('.plan.hl .pl-d')).toHaveAttribute('aria-expanded', 'true');
  await page.click('.plan.hl .pl-d'); await expect(page.locator('#pl_pro')).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('#pl_equipe')).toBeVisible(); await expect(page.locator('.pl-d').first()).toBeHidden();
});

test('mentions légales : éditeur identifié, plus rien à compléter', async ({ page }) => {
  await page.goto('/legal.html');
  const t = (await page.locator('body').innerText()).replace(/\u00a0/g, ' ');
  for (const x of ['entrepreneur individuel (EI)', 'R.C.S. Cayenne', 'SIRET : ', 'Directeur de la publication', 'aucune carte n’est débitée']) expect(t).toContain(x);
  expect(t).not.toContain('projet en cours de création');
  await expect(page.locator('.a-completer')).toHaveCount(0);
  await expect(page.locator('a[href="mailto:contact@kazdom.fr"]')).toHaveCount(2);
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('mot de passe : œil pour voir ou masquer, masqué au changement d’écran, pas de débordement', async ({ page }) => {
  for (const w of [320, 1100]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/#connexion'); await pret(page);
    await page.fill('#c_pw', 'essai-123');
    const b = page.locator('.pw:has(#c_pw) .pw-v');
    await expect(b).toHaveAttribute('aria-label', 'Voir le mot de passe');
    await expect(b.locator('.pw-b')).toBeHidden();
    await expect(page.locator('.pw:has(#c_pw2) .pw-v')).toBeHidden();
    await b.click();
    await expect(page.locator('#c_pw')).toHaveAttribute('type', 'text');
    await expect(b).toHaveAttribute('aria-label', 'Masquer le mot de passe');
    await expect(b.locator('.pw-b')).toBeVisible();
    await expect(page.locator('#c_pw')).toHaveValue('essai-123');
    await b.click();
    await expect(page.locator('#c_pw')).toHaveAttribute('type', 'password');
    await b.click();
    await page.evaluate(() => { location.hash = '#motdepasse'; });
    await expect(page.locator('#c_pw')).toHaveAttribute('type', 'password');
    await expect(b).toBeHidden();
    // Nouveau mot de passe : un seul geste montre les deux champs
    await page.evaluate(() => { for (const i of ['c_pw', 'c_pw2']) document.getElementById(i).hidden = false; });
    await b.click();
    await expect(page.locator('#c_pw2')).toHaveAttribute('type', 'text');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.goto('about:blank');
  }
});

test('mot de passe oublié : demande du lien, même réponse pour tous, champs vérifiés', async ({ page }) => {
  // Lien vers la démonstration : seulement pour ceux qui n'ont pas encore de compte
  await page.goto('/#inscription'); await pret(page);
  await expect(page.locator('#c_dem')).toBeVisible();
  await page.goto('/#connexion');
  await expect(page.locator('#c_dem')).toBeHidden();
  await page.click('#c_oub a');
  await expect(page.locator('#c_dem')).toBeHidden();
  await expect(page.locator('#c_h')).toHaveText('Mot de passe oublié');
  for (const id of ['#c_pw', '#c_in', '#c_mode', '#c_oub', '#c_pw2', '#c_nvv']) await expect(page.locator(id), id).toBeHidden();
  let corps = null, statut = 200;
  await page.route(/auth\/v1\/recover/, r => { corps = r.request(); return r.fulfill({ status: statut, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: statut == 200 ? '{}' : '{"code":"over_email_send_rate_limit","msg":"x"}' }); });
  await page.click('#c_oue');
  await expect(page.locator('#cmsg')).toContainText('Indiquez l’adresse e-mail');
  expect(corps).toBe(null);
  await page.fill('#c_mail', 'client@example.com');
  statut = 429; await page.click('#c_oue');
  await expect(page.locator('#cmsg')).toContainText('Attendez une minute');
  statut = 200; await page.click('#c_oue');
  await expect(page.locator('#cmsg')).toContainText('Si un compte existe avec cette adresse');
  expect(JSON.parse(corps.postData()).email).toBe('client@example.com');
  expect(decodeURIComponent(corps.url())).toContain('redirect_to=http://localhost:8765/');
  await expect(page.locator('#c_oue')).toBeDisabled();
  await page.click('#c_sw a');
  await expect(page.locator('#c_in')).toBeVisible();
  await expect(page.locator('#cmsg')).toHaveText('');
});

test('lien reçu par e-mail : expiré, puis nouveau mot de passe vérifié avant envoi', async ({ page }) => {
  await page.goto('/#error=access_denied&error_code=otp_expired&error_description=x'); await pret(page);
  await expect(page.locator('#cmsg')).toContainText('Ce lien a expiré ou a déjà servi');
  await expect(page.locator('#c_in')).toBeVisible();
  await page.goto('/?n=1#connexion'); await pret(page);
  let envois = 0;
  await page.route(/auth\/v1\/user/, r => { envois++; return r.abort(); });
  await page.evaluate(() => { S = null; RECUP = true; history.replaceState(null, '', '/'); route(); });
  await expect(page.locator('#c_h')).toHaveText('Nouveau mot de passe');
  for (const id of ['#c_mail', '#c_in', '#c_mode', '#c_oub', '#c_dem', '#c_oue']) await expect(page.locator(id), id).toBeHidden();
  await page.fill('#c_pw', 'abc'); await page.click('#c_nvv');
  await expect(page.locator('#cmsg')).toContainText('au moins 6 caractères');
  await page.fill('#c_pw', 'abcdef1'); await page.fill('#c_pw2', 'abcdef2'); await page.click('#c_nvv');
  await expect(page.locator('#cmsg')).toContainText('pas identiques');
  await page.fill('#c_pw2', 'abcdef1'); await page.click('#c_nvv');
  await expect(page.locator('#cmsg')).toContainText('n’est plus valable');
  expect(envois).toBe(0);
});

test('inscription et connexion : messages en français, e-mail à confirmer, renvoi du lien', async ({ page }) => {
  const h = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-Supabase-Api-Version', 'x-supabase-api-version': '2024-01-01' }, js = 'application/json';
  let rep = {}, renvois = 0, inscr = 0;
  const jouer = r => r.fulfill({ status: rep.s, contentType: js, headers: h, body: JSON.stringify(rep.b) });
  await page.route(/auth\/v1\/signup/, r => { inscr++; return jouer(r); });
  await page.route(/auth\/v1\/token/, jouer);
  await page.route(/auth\/v1\/resend/, r => { renvois++; return r.fulfill({ status: 200, contentType: js, headers: h, body: '{}' }); });
  await page.goto('/#inscription'); await pret(page);
  const dit = t => expect(page.locator('#cmsg')).toContainText(t);
  await page.fill('#c_nom', 'Essai BTP'); await page.check('#c_cgu');
  await page.fill('#c_mail', 'pasunemail'); await page.fill('#c_pw', 'abc'); await page.click('#c_up'); await dit('Vérifiez l’adresse');
  await page.fill('#c_mail', 'x@example.com'); await page.click('#c_up'); await dit('au moins 6 caractères');
  expect(inscr).toBe(0);
  await page.fill('#c_pw', 'abcdef1');
  for (const [s, code, t] of [[422, 'user_already_exists', 'a déjà un compte'], [422, 'weak_password', 'trop facile'], [429, 'over_email_send_rate_limit', 'Trop d’essais'], [500, 'unexpected_failure', 'n’a pas pu être créé']]) {
    rep = { s, b: { code, message: 'English text' } }; await page.click('#c_up'); await dit(t);
  }
  await expect(page.locator('#c_ren')).toBeHidden();
  rep = { s: 200, b: { id: 'u', email: 'x@example.com', identities: [] } };
  await page.click('#c_up'); await dit('Presque fini'); await expect(page.locator('#c_ren')).toBeVisible();
  await page.goto('/#connexion');
  await expect(page.locator('#c_ren')).toBeHidden(); await expect(page.locator('#cmsg')).toHaveText('');
  rep = { s: 400, b: { code: 'invalid_credentials', message: 'Invalid login credentials' } };
  await page.fill('#c_mail', 'x@example.com'); await page.fill('#c_pw', 'faux123'); await page.press('#c_pw', 'Enter'); await dit('incorrect');
  await expect(page.locator('#c_ren')).toBeHidden();
  rep = { s: 400, b: { code: 'email_not_confirmed', message: 'Email not confirmed' } };
  await page.click('#c_in'); await dit('pas encore confirmée');
  await page.click('#c_ren'); await dit('C’est renvoyé');
  expect(renvois).toBe(1); await expect(page.locator('#c_ren')).toBeDisabled();
  await page.unroute(/auth\/v1\/token/); await page.click('#c_in'); await dit('Pas de connexion à Internet');
});

test('lien personnel d’un artisan invité : inscription ouverte pour lui seul, 30 jours, lien déjà utilisé refusé', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('kz_ouvert'));
  const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  let jours = 30, demande = null;
  await page.route(/rpc\/infos_lien_artisan/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify(jours) }));
  await page.route(/auth\/v1\/signup/, r => { demande = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: '{"id":"u","email":"x@example.com","identities":[]}' }); });
  await page.goto('/?artisan=CODE123'); await pret(page);
  await expect(page.locator('#c_art')).toContainText('30 jours gratuits');
  expect(page.url()).not.toContain('CODE123');
  await expect(page.locator('#c_foot')).toContainText('30 jours');
  await expect(page.locator('#c_fer')).toBeHidden(); await expect(page.locator('#c_who')).toBeHidden();
  await page.fill('#c_nom', 'Essai BTP'); await page.fill('#c_mail', 'x@example.com'); await page.fill('#c_pw', 'abcdef1'); await page.check('#c_cgu'); await page.click('#c_up');
  await expect(page.locator('#cmsg')).toContainText('Presque fini');
  expect(demande.data.lien_artisan).toBe('CODE123'); expect(demande.data.type).toBeUndefined();
  await page.goto('/#accueil'); await expect(page.locator('#h_cta')).toHaveText('Essayer gratuitement 30 jours');
  // Lien déjà utilisé : retour à « Kazdom ouvre bientôt »
  jours = null; await page.goto('/?artisan=VIEUX'); await pret(page);
  await expect(page.locator('#c_art')).toContainText('a déjà servi');
  await expect(page.locator('#c_fer')).toBeVisible(); await expect(page.locator('#c_up')).toBeHidden();
  // Sans lien : toujours fermé
  await page.goto('/?n=2#inscription'); await pret(page);
  await expect(page.locator('#c_fer')).toBeVisible(); await expect(page.locator('#c_art')).toBeHidden();
});

test('guide « Bien démarrer » : 6 étapes, images chargées, liens depuis le site, pas de débordement', async ({ page }) => {
  await page.goto('/'); await pret(page);
  for (const l of ['footer', '#faq_guide', '#aide_c']) await expect(page.locator(l + ' a[href="guide.html"]'), l).toHaveCount(1);
  for (const w of [360, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/guide.html');
    await expect(page.locator('.gd-e')).toHaveCount(6);
    const r = await page.evaluate(async () => {
      const im = [...document.querySelectorAll('.gd-i img')];
      for (const i of im) { i.loading = 'eager'; await i.decode(); }
      return [im.length, im.every(i => i.naturalWidth == 780 && i.alt && i.naturalHeight == 2 * i.getAttribute('height')), document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.gd-s a')].every(a => document.querySelector(a.getAttribute('href')))];
    });
    expect(r).toEqual([8, true, true, true]);
  }
});

test('guide : sommaire en 6 cases alignées, images qui apparaissent en descendant', async ({ page }) => {
  for (const [w, col] of [[320, 2], [360, 2], [375, 2], [390, 2], [560, 3], [768, 3], [900, 6], [1280, 6]]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('/guide.html?w=' + w);
    await page.addStyleTag({ content: '.gd-s a{font-family:"DejaVu Sans",Verdana,sans-serif!important}' }); // police large : le texte passe à la ligne, il ne déborde jamais
    const r = await page.evaluate(() => { const b = [...document.querySelectorAll('.gd-s a')].map(a => a.getBoundingClientRect()); return [b.length, b.filter(x => Math.abs(x.top - b[0].top) < 2).length, b.every(x => x.height >= 44 && Math.abs(x.width - b[0].width) < 1), [...document.querySelectorAll('.gd-s a')].every(a => a.scrollWidth <= a.clientWidth), document.documentElement.scrollWidth <= innerWidth]; });
    expect(r).toEqual([6, col, true, true, true]);
  }
  const im = page.locator('#facture img');
  await expect(im).toHaveClass(/ap/);
  await page.click('.gd-s a[href="#facture"]');
  await expect(page.locator('#facture h2')).toBeInViewport();
  await expect(im).not.toHaveClass(/ap/);
  await expect(im).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('#prestations img.ap')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/guide.html?r');
  await expect(page.locator('.gd-i img.ap')).toHaveCount(0);
});

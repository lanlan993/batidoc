// Parcours complets sur la vraie base Supabase, avec des comptes jetables
// (adresses test.batidoc.…@example.com). Chaque compte est supprimé à la fin,
// même si le test échoue, grâce à la fonction supprimer_compte_test().
const { test, expect } = require('@playwright/test');
const path = require('path');
const MDP = 'TestBatidoc!2026x';

const nouveaux = [];
// « Confirm email » est activé : une vraie inscription enverrait un e-mail à une adresse
// @example.com inexistante (rebond). On garde le parcours de l'écran, mais la demande
// d'inscription est remplacée par creer_compte_test (compte de test déjà confirmé, aucun
// e-mail), puis par une connexion avec le mot de passe : le site reçoit une session normale.
const CLE = require('fs').readFileSync(path.join(__dirname, '..', 'js', 'compte.js'), 'utf8').match(/createClient\("([^"]+)","([^"]+)"/);
async function sansEmail(page) {
  await page.route(/\/auth\/v1\/signup/, async route => {
    const b = JSON.parse(route.request().postData() || '{}');
    const h = { apikey: CLE[2], Authorization: 'Bearer ' + CLE[2], 'Content-Type': 'application/json' };
    const c = await route.fetch({ url: CLE[1] + '/rest/v1/rpc/creer_compte_test', method: 'POST', headers: h, postData: JSON.stringify({ p_email: b.email, p_mdp: b.password, p_data: b.data || {}, p_cle: process.env.KZ_CLE_TEST || '' }) });
    if (!c.ok()) return route.fulfill({ response: c });
    const t = await route.fetch({ url: CLE[1] + '/auth/v1/token?grant_type=password', method: 'POST', headers: h, postData: JSON.stringify({ email: b.email, password: b.password }) });
    return route.fulfill({ response: t });
  });
}
async function inscrire(page, type, nom) {
  const email = `test.batidoc.${type}.${Date.now()}${Math.floor(Math.random() * 1e4)}@example.com`;
  page.on('dialog', d => d.type() === 'prompt' ? d.accept('Test de signalement') : d.accept());
  await page.route(/recherche-entreprises/, r => r.abort());
  await sansEmail(page);
  await page.goto(type === 'part' ? '/#particulier' : '/#inscription');
  await page.fill('#c_nom', nom); await page.fill('#c_mail', email); await page.fill('#c_pw', MDP);
  await page.check('#c_cgu');
  await page.click('#c_up');
  // Entreprise : on arrive sur « Mon accueil » (bienvenue), puis les tests vont dans « Mon espace »
  await expect(page).toHaveURL(type === 'part' ? /#annonces$/ : /#accueil$/, { timeout: 20_000 });
  nouveaux.push(page);
  if (type === 'ent') {
    await expect.poll(() => page.evaluate(() => !!E && AB), { timeout: 20_000 }).toBe(true);
    await expect(page.locator('#acc_moi')).toBeVisible();
    await expect(page.locator('#am_b')).toContainText('Bienvenue sur Kazdom');
    await page.evaluate(() => { location.hash = '#espace'; });
    await expect(page.locator('#v-espace')).toBeVisible();
  }
  return email;
}
// Dossiers de « Mes documents » : « Devis » d'un côté, factures, avoirs et avenants de l'autre.
// Un devis passe dans « Factures » dès son envoi en signature, sa signature ou sa première facture.
// Le client se choisit dans la liste (fiche créée d'avance, plus de saisie libre une fois connecté)
async function choisirCli(page, nom, x, cha) {
  await page.evaluate(async ([n, x]) => {
    if (!CLIENTS.some(c => c.nom == n)) {
      const r = await SB.from('clients').insert(Object.assign({ entreprise_id: E.id, nom: n }, x || {}));
      if (r.error) throw new Error(r.error.message);
      await chargerClients();
    }
  }, [nom, x || null]);
  await page.selectOption('#cli_s', { label: nom });
  // Choix de l'utilisateur : un devis a toujours un chantier
  if (cha || !(await page.inputValue('#cha'))) await chantier(page, cha || 'Chantier ' + nom);
}
// Chantier : choisi dans la liste (une fois connecté), créé par sa fiche s'il n'existe pas encore
async function chantier(page, nom, x) {
  if (!(await page.locator('#cha_s').isVisible())) { await page.fill('#cha', nom); return; }
  const id = await page.evaluate(n => { const c = OPS.ch.find(c => c.nom == n); return c ? c.id : ''; }, nom);
  if (id) { await page.selectOption('#cha_s', id); }
  else {
    await page.selectOption('#cha_s', 'new');
    await page.fill('#ch_n', nom);
    if (x && x.adresse) await page.fill('#ch_a', x.adresse);
    if (x && x.cp) await page.fill('#ch_cp', x.cp);
    if (x && x.commune) await page.fill('#ch_v', x.commune);
    await page.click('#cha_nf [data-chf="ok"]');
    await expect(page.locator('#cha_nf')).toBeHidden({ timeout: 15_000 });
  }
  await expect(page.locator('#cha')).toHaveValue(nom);
}
async function dossier(page, k) { if (k == 'devis' || k == 'factures') k = 'chantiers'; await page.click('#es_tabs [data-es="docs"]');
  // Un dossier ouvert cache les autres : revenir à « Tous les dossiers » si besoin
  const t = page.locator('#dl_f [data-dlf="' + k + '"]'); if (!(await t.isVisible())) await page.click('#dl_f [data-dlr]'); await t.click(); }
// Choix de l'utilisateur : on ne facture qu'un devis accepté (signature en ligne ou « Le client a accepté »)
// Choix de l'utilisateur : le devis accepté devient aussitôt une facture (préparée par la base, affichée tout de suite).
// facture = true : on reste sur la facture ; sinon on revient au devis.
async function accepter(page, facture) {
  await expect(page.locator('#dv_suivi')).toContainText('le client doit d’abord accepter le devis');
  const num = (await page.textContent('#dv_t')).replace(/^Devis /, '');
  await page.click('[data-et="ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_msg')).toContainText('Devis accepté : il est devenu cette facture');
  if (facture) return;
  await dossier(page, 'devis');
  await page.locator('#dl .item', { hasText: num }).locator('[data-o]').click();
  await expect(page.locator('#dv_etat')).toContainText('Accepté par le client le');
}
async function trouver(page, num) {
  for (const k of ['chantiers']) { await dossier(page, k); const it = page.locator('#dl .item', { hasText: num }); if (await it.count()) return it.first(); }
  throw new Error('document introuvable : ' + num);
}
// Choix de l'utilisateur : une facture se fait toujours depuis un devis.
// Enregistre un devis (prep remplit l'éditeur), l'accepte : la facture préparée s'ouvre, puis « Modifier » sur place.
async function facturerDevis(page, prep) {
  await page.click('#es_tabs [data-es="doc"]'); await page.click('#nw');
  await prep();
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  const num = await page.inputValue('#num');
  await dossier(page, 'devis');
  await page.locator('#dl .item', { hasText: num }).locator('[data-o]').click();
  await accepter(page, true);
  await page.click('#dv_mod');
  await expect(page.locator('#ed')).toBeVisible();
  await expect(page.locator('#type')).toHaveValue('Facture');
  return num;
}
// « Plus de détails » de la carte Tâches ouvert (les tests remplissent ces champs)
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('bd_plus', '1'); localStorage.setItem('bd_reg', '1'); localStorage.setItem('bd_dlo', 'tous'); } catch (e) {} }); });
test.afterEach(async () => {
  for (const p of nouveaux.splice(0)) {
    const r = await p.evaluate(async () => (await SB.rpc('supprimer_compte_test')).error?.message || 'ok').catch(e => e.message);
    expect(r, 'suppression du compte de test').toBe('ok');
  }
});

// Un devis demande au moins un lot avant toute prestation (choix de l'utilisateur, 20/12/2026)
const unLot = async (p, nom = 'Travaux') => { await p.fill('#lot_n', nom); await p.click('#part'); };
// Prestation libre dans un nouveau lot (« Supplément »), depuis la feuille plus / moins-value de l'avenant
const pvLibre = async (page, prix, lot = 'Supplément') => {
  if (!(await page.locator('#mo').count())) await page.click('#mo_go');
  await page.fill('#mo_ln', lot); await page.click('#mo [data-monl]');
  await page.click('#mo .mo-new [data-mof]');
  await page.fill('#mof_l', 'Travaux en plus'); await page.fill('#mof_p', prix); await page.click('#mo [data-mofa="+"]');
  await page.click('#mo .chp-x'); await expect(page.locator('#mo')).toHaveCount(0);
};

test('dossier de réponse : pièces, statut, notes, fichier, devis, suppression', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await page.goto('/#marches');
  await expect(page.locator('#m_l')).toContainText('Choisissez votre territoire');
  await page.click('#m_tabs [data-ty="public"]'); await page.selectOption('#m_t', 'tous');
  await page.locator('#m_l [data-d]').first().click();
  await expect(page).toHaveURL(/#dossier$/);
  await expect(page.locator('#d_c input[type=checkbox]')).toHaveCount(16);
  await expect(page.locator('#d_c [data-et="Si vous êtes retenu"]')).toContainText('Certificat de congés payés du BTP');
  await expect(page.locator('#d_c .ds-dce > a')).toHaveAttribute('href', /^https?:/);
  await expect(page.locator('#d_c .ds-e')).toHaveCount(4);
  await expect(page.locator('#d_c .ds-e[open]')).toHaveCount(0);

  await page.locator('#d_c [data-et="Candidature"] summary').click();
  await page.locator('#d_c [data-f="0"]').check();
  await expect(page.locator('#d_c')).toContainText('1 sur 11', { timeout: 15_000 });
  await page.selectOption('#d_st', 'depose');
  await expect(page.locator('#d_m')).toHaveText('Statut enregistré ✓');
  await page.fill('#d_n', 'Visite de site obligatoire ?'); await page.locator('#d_st').focus();
  await expect(page.locator('#d_m')).toHaveText('Notes enregistrées ✓');
  await page.locator('#d_c [data-u="1"]').setInputFiles(path.join(__dirname, 'fichiers', 'piece.txt'));
  await expect(page.locator('#d_c [data-o]')).toHaveText('📎 piece.txt');
  const contenu = await page.evaluate(async () => { const s = await SB.storage.from('dossiers').createSignedUrl(PC[1].fichier_path, 60); return (await fetch(s.data.signedUrl)).text(); });
  expect(contenu).toContain('Pièce de test Kazdom');

  await page.reload();
  await expect(page.locator('#d_st')).toHaveValue('depose', { timeout: 20_000 });
  await expect(page.locator('#d_n')).toHaveValue('Visite de site obligatoire ?');
  await expect(page.locator('#d_c [data-f="0"]')).toBeChecked();
  await page.locator('#d_c [data-et="Candidature"] summary').click();
  await page.locator('#d_c [data-x]').click();
  await expect(page.locator('#d_c [data-o]')).toHaveCount(0);

  await page.locator('#d_c [data-et="Offre"] summary').click();
  // Mémoire technique : rempli, enregistré, transformé en PDF et joint
  await page.locator('#d_c [data-mto]').click();
  await expect(page.locator('#mt_ent')).toHaveValue(/Entreprise Test Claude/, { timeout: 20_000 });
  await page.fill('#mt_meth', 'Étape 1 : préparation.\n- protections\n- nettoyage');
  await page.locator('#mt [data-mt="pdf"]').click();
  await expect(page.locator('#d_c [data-o]')).toHaveText('📎 Memoire-technique.pdf', { timeout: 60_000 });
  const pdf = await page.evaluate(async () => { const s = await SB.storage.from('dossiers').createSignedUrl(PC.find(p => p.code == 'memoire').fichier_path, 60); const b = new Uint8Array(await (await fetch(s.data.signedUrl)).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(t); });
  expect(Buffer.from(pdf, 'base64').subarray(0, 4).toString()).toBe('%PDF');
  if (process.env.PDF_SORTIE) require('fs').writeFileSync(process.env.PDF_SORTIE, Buffer.from(pdf, 'base64'));
  expect(await page.evaluate(async () => (await SB.from('dossiers').select('memoire').eq('id', DS.id).single()).data.memoire.meth)).toContain('protections');
  await expect(page.locator('#d_c [data-mto]')).toContainText('Continuer mon mémoire');

  // Dépôt : dossier complet en ZIP, accusé de réception = dossier déposé
  await page.selectOption('#d_st', 'en_cours');
  await expect(page.locator('.dp-c')).toHaveCount(1);
  const [zip] = await Promise.all([page.waitForEvent('download'), page.locator('#d_c [data-dpz]').click()]);
  expect(zip.suggestedFilename()).toMatch(/^Dossier-.+\.zip$/);
  expect(require('fs').readFileSync(await zip.path()).toString('latin1')).toContain('2-Offre/01-Memoire-technique.pdf');
  await expect(page.locator('#d_c .dp-et li')).toHaveCount(3);
  await page.reload(); // retenu en base : toujours là en revenant
  await expect(page.locator('#d_c .dp-et li')).toHaveCount(3, { timeout: 20_000 });
  await page.locator('#d_c [data-dpo]').click();
  await expect(page.locator('#d_c .dp-g ol')).toBeVisible();
  await page.locator('#d_c .dp-z [data-u]').setInputFiles(path.join(__dirname, 'fichiers', 'piece.txt'));
  await expect(page.locator('#d_st')).toHaveValue('depose', { timeout: 20_000 });
  expect(await page.evaluate(async () => (await SB.from('dossiers').select('statut').eq('id', DS.id).single()).data.statut)).toBe('depose');
  await expect(page.locator('#d_c .dp-z h2')).toHaveText('✅ Offre déposée');

  await page.locator('#d_c [data-et="Offre"] summary').click();
  await page.locator('#d_c [data-q]').click();
  await expect(page).toHaveURL(/#espace$/);
  await expect(page.locator('#type')).toHaveValue('Devis');
  await expect(page.locator('#cha')).not.toHaveValue('');

  await page.goto('/#marches');
  await page.locator('#ds_l [data-g]').click();
  await page.locator('#d_c [data-del]').click();
  await expect(page).toHaveURL(/#marches$/);
  await expect(page.locator('#ds_c')).toBeHidden();
});

test('annonce privée : un particulier publie, une entreprise est intéressée', async ({ browser }) => {
  const P = await (await browser.newContext()).newPage();
  const E = await (await browser.newContext()).newPage();
  const titre = 'Test Kazdom ' + Date.now() + ' : terrasse carrelée';

  await inscrire(P, 'part', 'Marie Test');
  await expect(P.locator('#n_m')).toBeHidden(); await expect(P.locator('#n_p')).toBeVisible();
  await P.fill('#an_ti', titre); await P.fill('#an_co', 'Le Lamentin');
  await P.fill('#an_d', 'Annonce de test automatique.'); await P.fill('#an_b', '3000');
  await P.click('#an_ok');
  await expect(P.locator('#an_m')).toContainText('Annonce publiée');
  await P.goto('/#marches'); await expect(P).toHaveURL(/#annonces$/);
  await P.goto('/#accueil');
  await expect(P.locator('#acc_pub h1')).toBeVisible();
  await expect(P.locator('#ab_t')).toHaveText('Bonjour Marie');
  await expect(P.locator('#h_cta')).toHaveAttribute('href', '#annonces');
  await expect(P.locator('#acc_tarifs')).toBeHidden();
  await P.goto('/#annonces');

  await inscrire(E, 'ent', 'Entreprise Test Claude');
  await E.goto('/#marches'); await E.click('#m_tabs [data-ty="prive"]'); await E.selectOption('#m_t', 'tous');
  const annonce = E.locator('#m_l .item', { hasText: titre });
  await expect(annonce).toContainText('budget 3 000,00 €');
  await annonce.locator('[data-i]').click();
  await E.fill('#if_t', '0596 00 00 00'); await E.fill('#if_e', 'contact@entreprise-test.example'); await E.fill('#if_m', 'Disponible lundi.');
  await E.locator('[data-is]').click();
  await expect(annonce.locator('[data-i]')).toHaveText('Intéressé ✓');
  // L'auteur est prévenu par e-mail (fonction emails-auto appelée par la base ; adresse @example.com : rien n'est envoyé)
  await expect.poll(() => E.evaluate(async () => (await SB.from('marches_interets').select('notifie_le').eq('entreprise_id', window.E.id)).data?.[0]?.notifie_le || null), { timeout: 30_000 }).not.toBeNull();
  await annonce.locator('[data-sg]').click();
  await E.click('#m_tabs [data-ty="public"]');
  await expect(E.locator('#m_l .item', { hasText: titre })).toHaveCount(0);

  await P.reload();
  await expect(P.locator('#an_l .int')).toContainText('Entreprise Test Claude');
  await expect(P.locator('#an_l .int a[href^="tel:"]')).toHaveAttribute('href', 'tel:0596000000');
  await P.locator('#an_l [data-cl]').click();
  await expect(P.locator('#an_l')).toContainText('Terminée');
  await E.click('#m_tabs [data-ty="prive"]');
  await expect(E.locator('#m_l .item', { hasText: titre })).toHaveCount(0);
  await P.locator('#an_l [data-rm]').click();
  await expect(P.locator('#an_l')).toContainText('Aucune annonce');
});

test('messagerie : l’entreprise et le particulier discutent, devis envoyé dans la conversation', async ({ browser }) => {
  const P = await (await browser.newContext()).newPage();
  const E = await (await browser.newContext()).newPage();
  const titre = 'Test Kazdom ' + Date.now() + ' : salle de bain';
  await inscrire(P, 'part', 'Marie Test');
  await P.fill('#an_ti', titre); await P.fill('#an_co', 'Schoelcher');
  await P.fill('#an_d', 'Annonce de test automatique.'); await P.click('#an_ok');
  await expect(P.locator('#an_m')).toContainText('Annonce publiée');

  await inscrire(E, 'ent', 'Entreprise Test Chat');
  // Un devis prêt à envoyer
  await choisirCli(E, 'Client Chat'); await unLot(E); await E.click('#free'); await E.fill('[data-p="1"]', '500');
  await E.click('#sv'); await expect(E.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await E.goto('/#marches'); await E.click('#m_tabs [data-ty="prive"]'); await E.selectOption('#m_t', 'tous');
  const annonce = E.locator('#m_l .item', { hasText: titre });
  await expect(annonce.locator('[data-cvm]')).toHaveCount(0);
  await annonce.locator('[data-i]').click();
  await E.fill('#if_t', '0596 00 00 00'); await E.fill('#if_m', 'Disponible lundi.');
  await E.locator('[data-is]').click();
  await annonce.locator('[data-cvm]').click();
  await expect(E.locator('#cv')).toBeVisible();
  await expect(E.locator('#cv_t')).toHaveText('Particulier');
  await expect(E.locator('#cv_m')).toContainText('Disponible lundi.');
  await E.fill('#cv_s', 'Bonjour, je peux passer voir la salle de bain mardi ?');
  await E.click('#cv_go');
  await expect(E.locator('#cv_m .cv-bu.moi').last()).toContainText('mardi');
  // L'auteur est prévenu par e-mail (une fois par heure au plus)
  await expect.poll(() => E.evaluate(async () => (await SB.from('marches_interets').select('notif_auteur_le').eq('entreprise_id', window.E.id)).data?.[0]?.notif_auteur_le || null), { timeout: 30_000 }).not.toBeNull();
  // Envoi du devis : lien de signature créé puis posté dans la conversation
  await E.click('[data-cva="devis"]');
  await E.locator('[data-cvd]').first().click();
  await expect(E.locator('#cv')).toBeVisible({ timeout: 30_000 });
  await expect(E.locator('#cv_m .cv-bu.dv')).toContainText('Devis n° D-');
  await expect(E.locator('#cv_m .cv-bu.dv')).toContainText('542,50 € TTC');
  await E.click('[data-cva="x"]');
  await expect(E.locator('#cv_c')).toBeVisible();
  await expect(E.locator('#cv_l')).toContainText('Particulier');

  // Le particulier voit le nouveau message, répond et peut ouvrir le devis à signer
  await P.reload();
  await expect(P.locator('#cv_an')).toContainText('nouveaux messages', { timeout: 20_000 });
  const bt = P.locator('#an_l .int [data-cvm]');
  await expect(bt.locator('.bdg')).toHaveText('2');
  await bt.click();
  await expect(P.locator('#cv_t')).toHaveText('Entreprise Test Chat');
  await expect(P.locator('#cv_m')).toContainText('mardi');
  const lien = P.locator('#cv_m .cv-bu.dv a');
  await expect(lien).toHaveText('Lire et signer le devis');
  await expect(lien).toHaveAttribute('href', /^\?signer=[0-9a-f]{36}$/);
  await P.fill('#cv_s', 'Oui, mardi 9 h.'); await P.click('#cv_go');
  await expect(P.locator('#cv_m .cv-bu.moi').last()).toContainText('mardi 9 h');
  await expect(bt.locator('.bdg')).toHaveCount(0);
  // Devis accepté → facture émise → envoyée dans la conversation avec l'IBAN de l'entreprise
  await P.click('[data-cva="x"]');
  await E.goto('/#espace'); await E.click('#es_tabs [data-es="ent"]');
  await E.fill('#e_iban', 'FR76 3000 6000 0112 3456 7890 188');
  await expect(E.locator('#e_iban_m')).toContainText('IBAN incomplet ou erroné');
  await E.fill('#e_iban', 'fr76 3000 6000 0112 3456 7890 189'); await E.fill('#e_bic', 'bnpafrpp');
  await expect(E.locator('#e_iban_m')).toHaveText('');
  await expect.poll(() => E.evaluate(async () => (await SB.from('entreprises').select('iban,bic').eq('id', window.E.id).single()).data), { timeout: 15_000 }).toEqual({ iban: 'FR7630006000011234567890189', bic: 'BNPAFRPP' });
  await E.reload(); await expect(E.locator('#v-espace')).toBeVisible();
  await (await trouver(E, 'D-2026-001')).locator('[data-o]').click();
  await accepter(E, true);
  await expect(E.locator('#dv_s')).toContainText('Règlement par virement : IBAN FR76 3000 6000 0112 3456 7890 189 · BIC BNPAFRPP');
  await E.click('#dv_em'); await expect(E.locator('#dv_em')).toContainText('Confirmer'); await E.click('#dv_em');
  await expect(E.locator('#dv_t')).toHaveText(/^Facture F-2026-001/, { timeout: 15_000 });
  await E.goto('/#marches');
  await E.locator('#cv_l [data-cvo]').first().click();
  await E.click('[data-cva="fact"]');
  await E.locator('[data-cvf]').first().click();
  await expect(E.locator('#cv')).toBeVisible({ timeout: 30_000 });
  const carteE = E.locator('#cv_m .cv-bu.fa');
  await expect(carteE).toContainText('Facture n° F-2026-001');
  await expect(carteE).toContainText('542,50');
  await E.click('[data-cva="x"]');
  // Le particulier voit la facture, l'IBAN, peut l'ouvrir ; une fois le paiement noté par l'entreprise : « Payée »
  await P.reload();
  await P.locator('#an_l .int [data-cvm]').click();
  const carte = P.locator('#cv_m .cv-bu.fa');
  await expect(carte).toContainText('⏳ À payer');
  await expect(carte).toContainText('FR76 3000 6000 0112 3456 7890 189');
  await expect(carte).toContainText('BIC : BNPAFRPP');
  await expect(carte).toContainText('Libellé du virement : « Facture F-2026-001 »');
  await carte.locator('[data-cva="vfa"]').click();
  await expect(P.locator('#cv_fv iframe')).toBeVisible();
  await expect(P.frameLocator('#cv_fv iframe').locator('body')).toContainText('F-2026-001');
  await P.click('#cv_fvx');
  await E.evaluate(async () => { const f = (await SB.from('documents').select('id,total_ttc').eq('numero', 'F-2026-001').eq('entreprise_id', window.E.id).single()).data;
    const r = await SB.from('paiements').insert({ document_id: f.id, entreprise_id: window.E.id, montant: f.total_ttc, date_paiement: new Date().toISOString().slice(0, 10), mode: 'virement' }); if (r.error) throw r.error; });
  await expect(carte).toContainText('✅ Payée', { timeout: 20_000 });
  await expect(carte.locator('[data-cvrib]')).toBeHidden();
  // L'auteur ferme la conversation : l'entreprise ne peut plus écrire
  await P.click('[data-cva="fermer"]');
  await expect(P.locator('#cv_f')).toContainText('Conversation fermée');
  const r = await E.evaluate(async (m) => { const c = (await SB.rpc('mes_conversations')).data[0]; return (await SB.rpc('envoyer_message', { p_marche: c.marche_id, p_entreprise: c.entreprise_id, p_texte: 'encore ?', p_code: null })).error?.message || ''; });
  expect(r).toContain('conversation_fermee');
  await P.click('[data-cva="x"]');
  await P.locator('#an_l [data-rm]').click();
  await expect(P.locator('#an_l')).toContainText('Aucune annonce');
  // Annonce supprimée : la conversation et ses messages aussi
  await expect.poll(() => E.evaluate(async () => ((await SB.rpc('mes_conversations')).data || []).length)).toBe(0);
});

test('messagerie entre entreprises : équipe de l’auteur, fiche client remplie, autoliquidation, facture reçue en dépense', async ({ browser }) => {
  test.setTimeout(180_000);
  const A = await (await browser.newContext()).newPage();
  const B = await (await browser.newContext()).newPage();
  const titre = 'Test Kazdom ' + Date.now() + ' : sous-traitance carrelage';
  await inscrire(A, 'ent', 'Entreprise Auteur Test');
  await A.evaluate(async () => { const r = await SB.from('entreprises').update({ siret: '12345678900011', adresse: '1 rue du Test, 97200 Fort-de-France', email: 'test.batidoc.auteur@example.com' }).eq('id', E.id); if (r.error) throw r.error; });
  // Un employé de l'entreprise auteur (formule Équipe pendant l'essai)
  await A.click('#es_tabs [data-es="ent"]'); await A.click('#eq [data-inv]');
  await expect(A.locator('#eq .eq-m')).toContainText('Lien créé');
  const lien = await A.locator('#eq .eq-url').inputValue();
  const emp = await (await browser.newContext({ ...require('@playwright/test').devices['iPhone 13'], baseURL: 'http://localhost:8765' })).newPage();
  emp.on('dialog', d => d.accept()); await sansEmail(emp);
  await emp.goto(lien);
  await expect(emp.locator('#c_inv')).toContainText('Entreprise Auteur Test');
  await emp.fill('#c_nom', 'Employé Auteur'); await emp.fill('#c_mail', `test.batidoc.emp.${Date.now()}@example.com`);
  await emp.fill('#c_pw', MDP); await emp.check('#c_cgu'); await emp.click('#c_up');
  await expect(emp).toHaveURL(/#accueil$/, { timeout: 20_000 }); nouveaux.push(emp);
  await expect.poll(() => emp.evaluate(() => E && E.nom), { timeout: 20_000 }).toBe('Entreprise Auteur Test');
  // Le patron publie l'annonce au nom de l'entreprise
  await A.goto('/#accueil'); await A.click('.am-pub'); await expect(A.locator('#an_ti')).toBeFocused();
  await A.fill('#an_ti', titre); await A.fill('#an_co', 'Le Lamentin');
  await A.fill('#an_d', 'Annonce de test automatique.'); await A.click('#an_ok');
  await expect(A.locator('#an_m')).toContainText('Annonce publiée');
  // L'employé voit l'annonce de son entreprise dans « Mes annonces »
  await emp.goto('/#annonces'); await expect(emp.locator('#an_l')).toContainText(titre, { timeout: 20_000 });

  await inscrire(B, 'ent', 'Entreprise Sous-traitant Test');
  await B.goto('/#marches'); await B.click('#m_tabs [data-ty="prive"]'); await B.selectOption('#m_t', 'tous');
  const annonce = B.locator('#m_l .item', { hasText: titre });
  await annonce.locator('[data-i]').click();
  await B.fill('#if_t', '0596 00 00 01'); await B.fill('#if_m', 'Disponible pour la sous-traitance.');
  await B.locator('[data-is]').click();
  await annonce.locator('[data-cvm]').click();
  await expect(B.locator('#cv_t')).toHaveText('Entreprise Auteur Test');
  await B.fill('#cv_s', 'Bonjour, quelle surface de carrelage ?'); await B.click('#cv_go');
  await expect(B.locator('#cv_m .cv-bu.moi').last()).toContainText('surface');
  // L'annonce est en évidence sur « Mon accueil » de toute l'équipe, et pas proposée à sa propre entreprise dans Marchés
  await emp.goto('/#marches'); await emp.click('#m_tabs [data-ty="prive"]'); await emp.selectOption('#m_t', 'tous');
  await expect(emp.locator('#m_l .item', { hasText: titre }).locator('a[data-an-go]')).toHaveText('Votre annonce', { timeout: 20_000 });
  await emp.goto('/#accueil');
  await expect(emp.locator('#am_an')).toContainText('1 entreprise intéressée', { timeout: 20_000 });
  await expect(emp.locator('#am_an')).toContainText('1 nouveau message');
  await emp.locator('#am_an [data-an-go]').first().click();
  await expect(emp.locator('#an_l .line', { hasText: titre })).toBeInViewport({ timeout: 20_000 });

  // 1. L'employé de l'auteur voit la conversation dans « Mes conversations » et répond
  await emp.goto('/#marches');
  const ligne = emp.locator('#cv_l [data-cvo]', { hasText: 'Entreprise Sous-traitant Test' });
  await expect(ligne).toContainText('📢 Votre annonce', { timeout: 20_000 });
  await ligne.click();
  await expect(emp.locator('#cv_m')).toContainText('quelle surface');
  await emp.fill('#cv_s', '40 m², merci.'); await emp.click('#cv_go');
  await expect(emp.locator('#cv_m .cv-bu.moi').last()).toContainText('40 m²');
  await expect(emp.locator('[data-cva="fermer"]')).toBeVisible();
  await emp.click('[data-cva="x"]');

  // 2. « Préparer un devis » : fiche client de l'entreprise auteur créée et choisie ; 4. rappel d'autoliquidation
  // Sur téléphone, rien ne déborde (la rangée de boutons de l’annonce passe à la ligne)
  expect(await B.evaluate(() => innerWidth)).toBe(390);
  await B.click('[data-cva="prep"]');
  await expect(B.locator('#cli_s option:checked')).toHaveText('Entreprise Auteur Test', { timeout: 15_000 });
  const fiche = await B.evaluate(() => CLIENTS.find(c => c.nom == 'Entreprise Auteur Test'));
  expect(fiche).toMatchObject({ siren: '123456789', adresse: '1 rue du Test, 97200 Fort-de-France', categorie: 'entreprise' });
  expect(await B.inputValue('#obj')).toBe(titre);
  await B.evaluate(() => { const d = document.getElementById('reg'); if (d) d.open = true; });
  await expect(B.locator('#alq_n')).toBeVisible();
  await B.check('#alq'); await expect(B.locator('#alq_n')).toBeHidden();
  await chantier(B, 'Carrelage Auteur'); await unLot(B); await B.click('#free'); await B.fill('[data-p="1"]', '500');
  await B.click('#sv'); await expect(B.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  // Devis accepté → facture émise → envoyée dans la conversation
  await B.reload(); await expect(B.locator('#v-espace')).toBeVisible();
  await B.click('#es_tabs [data-es="docs"]'); await expect(B.locator('#dl_f [data-dlf="chantiers"]')).toBeVisible({ timeout: 20_000 });
  await (await trouver(B, 'D-2026-001')).locator('[data-o]').click();
  await accepter(B, true);
  await B.click('#dv_em'); await expect(B.locator('#dv_em')).toContainText('Confirmer'); await B.click('#dv_em');
  await expect(B.locator('#dv_t')).toHaveText(/^Facture F-2026-001/, { timeout: 15_000 });
  await B.goto('/#marches');
  await B.locator('#cv_l [data-cvo]').first().click();
  await B.click('[data-cva="fact"]'); await B.locator('[data-cvf]').first().click();
  await expect(B.locator('#cv_m .cv-bu.fa')).toContainText('Facture n° F-2026-001', { timeout: 30_000 });
  await expect(B.locator('#cv_m [data-cvdep]')).toHaveCount(0);

  // 3. L'auteur ajoute la facture reçue à ses dépenses (sur un de ses chantiers), une seule fois
  await A.evaluate(async () => { const r = await SB.from('chantiers').insert({ entreprise_id: E.id, nom: 'Résidence Test' }); if (r.error) throw r.error; });
  await A.goto('/#marches');
  await A.locator('#cv_l [data-cvo]', { hasText: 'Entreprise Sous-traitant Test' }).click();
  const dep = A.locator('#cv_m [data-cvdep]');
  await expect(dep).toContainText('500,00 € HT en « Sous-traitance »', { timeout: 20_000 });
  await dep.locator('[data-cvdch]').selectOption({ label: 'Résidence Test' });
  await dep.locator('[data-cva="dep"]').click();
  await expect(dep).toContainText('✅ Ajoutée à vos dépenses (chantier « Résidence Test »)', { timeout: 15_000 });
  const d = await A.evaluate(async () => (await SB.from('depenses').select('categorie,montant_ht,libelle').eq('entreprise_id', E.id)).data);
  expect(d).toEqual([{ categorie: 'sous_traitance', montant_ht: 500, libelle: 'Facture F-2026-001 — Entreprise Sous-traitant Test' }]);
  const dbl = await A.evaluate(async () => { const m = (await SB.from('messages_annonces').select('id').not('facture_id', 'is', null).single()).data;
    const c = (await SB.from('chantiers').select('id').eq('entreprise_id', E.id).single()).data;
    return (await SB.from('depenses').insert({ entreprise_id: E.id, chantier_id: c.id, categorie: 'sous_traitance', montant_ht: 500, date_depense: '2026-12-22', facture_recue: m.id })).error?.message || ''; });
  expect(dbl).toMatch(/duplicate|unique/);
  // Le particulier jamais concerné : la fiche client n'est lisible que pour une annonce d'entreprise ; un tiers est refusé
  const tiers = await B.evaluate(async () => (await SB.rpc('client_conversation', { p_marche: '00000000-0000-0000-0000-000000000000', p_entreprise: E.id })).error?.message || '');
  expect(tiers).toContain('interdit');
  await A.click('[data-cva="x"]');
  // L'employé peut aussi gérer (supprimer) l'annonce de son entreprise
  await emp.goto('/#annonces'); await emp.locator('#an_l [data-rm]').click();
  await expect(emp.locator('#an_l')).toContainText('Aucune annonce');
  await expect.poll(() => B.evaluate(async () => ((await SB.rpc('mes_conversations')).data || []).length)).toBe(0);
});

test('abonnement : l’essai propose les 3 formules et le paiement répond', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  // « Mon espace » rangé en onglets : une seule rubrique à la fois
  await expect(page.locator('#es_tabs [data-es]')).toHaveCount(5);
  // Téléphone : plus de carte « Aperçu » en bas, la bulle sur le côté suffit
  await expect(page.locator('#prev')).toBeHidden();
  await expect(page.locator('#go')).toBeVisible();
  await expect(page.locator('#abo')).toBeHidden();
  await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#e_nom')).toBeVisible();
  await expect(page.locator('#prev')).toBeHidden();
  await page.click('#es_tabs [data-es="docs"]');
  await expect(page.locator('#dl')).toBeVisible();
  await expect(page.locator('#e_nom')).toBeHidden();
  // « Voir » un document enregistré : il s'affiche sans quitter « Mes documents »
  await page.click('#es_tabs [data-es="doc"]');
  await choisirCli(page, 'Client Visionneuse', { adresse: '3 rue du Test, 97200 Fort-de-France' });
  // Objet du devis, début (date) et durée (nombre + unité) ; déchets ouverts par leur bouton
  // Sans chantier : enregistrement refusé, même avec un objet
  await page.selectOption('#cha_s', ''); await page.fill('#obj', 'Construction de 80 logements');
  await expect(page.locator('#mq')).toContainText('chantier');
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Indiquez le chantier du devis');
  await expect(page.locator('#cho_n')).toHaveClass(/err/);
  await chantier(page, 'Résidence Test');
  await expect(page.locator('#cho_n')).not.toHaveClass(/err/);
  await expect(page.locator('#trav')).toBeHidden();
  await page.fill('#trav_n', '3'); await page.selectOption('#trav_u', 'j');
  await expect(page.locator('#dch_q')).toBeHidden();
  await page.click('#dch_o');
  await page.selectOption('#val', '60');
  await page.selectOption('#delai', '15');
  await page.fill('#dch_q', '1 m³'); await page.fill('#dch_tri', 'gravats séparés');
  await page.fill('#dch_col', 'Déchetterie Test, Le Lamentin'); await page.fill('#dch_cout', '80');
  // catalogue en ligne (catalogue_base) : rangé en 4 lots, aucun corps de métier hors lot
  await expect.poll(() => page.evaluate(() => C.length)).toBeGreaterThan(350);
  expect(await page.evaluate(() => C.filter(c => lotDe(c[0]) == 'Autres').length)).toBe(0);
  await expect(page.locator('#lots .lot')).toHaveCount(4);
  await unLot(page); await page.locator('#cat .item').first().click();
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await page.click('#nw');
  await choisirCli(page, 'Brouillon en cours');
  await dossier(page, 'devis');
  await page.locator('#dl [data-o]').first().click();
  await expect(page.locator('#dv')).toBeVisible();
  await expect(page.locator('#dv_s')).toContainText('Client Visionneuse');
  // Mentions enregistrées avec le document
  await expect(page.locator('#dv_s')).toContainText('3 rue du Test, 97200 Fort-de-France');
  await expect(page.locator('#dv_s')).toContainText('Travaux : durée 3 jours.');
  await expect(page.locator('#dv_s')).toContainText('Objet : Construction de 80 logements');
  await expect(page.locator('#dv_s')).toContainText('Devis gratuit, valable 60 jours.');
  await expect(page.locator('#dv_s')).toContainText('solde à 15 jours');
  await expect(page.locator('#dv_s')).toContainText(/quantité estimée 1 m³ ; tri prévu : gravats séparés ; point\(s\) de collecte : Déchetterie Test, Le Lamentin ; coût estimé de la gestion et de l’enlèvement : 80,00\s€ HT\./);
  await expect(page.locator('#dv_mq')).toContainText('SIRET');
  await expect(page.locator('#prev')).toBeHidden();
  await expect(page.locator('#es_tabs [data-es="docs"]')).toHaveClass(/on/);
  await expect(page.locator('#cli')).toHaveValue('Brouillon en cours');
  // Télécharger le PDF (formules Pro et Équipe ; l'essai donne accès à tout)
  await expect(page.locator('#dv_p')).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#dv_pdf')]);
  expect(dl.suggestedFilename()).toBe('Devis-D-2026-001.pdf');
  const fs = require('fs'); const chemin = await dl.path();
  expect(fs.readFileSync(chemin).subarray(0, 4).toString()).toBe('%PDF');
  expect(fs.statSync(chemin).size).toBeGreaterThan(5000);
  // Envoi par e-mail PAR KAZDOM (fonction envoyer-email simulée) : adresse, objet et message prêts, PDF joint
  await page.evaluate(() => { window.LIENS = []; window.ouvrirLien = (u) => window.LIENS.push(u); });
  let envoi = null;
  await page.route('**/functions/v1/envoyer-email', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'ok' });
    envoi = r.request().postDataJSON();
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, copie: !!envoi.copie }) });
  });
  await page.click('#dv_mail');
  await expect(page.locator('#dv_env')).toBeVisible();
  await expect(page.locator('#dv_suj')).toHaveValue(/^Devis D-2026-001/);
  await expect(page.locator('#dv_txt')).toHaveValue(/notre devis n° D-2026-001/);
  await page.fill('#dv_dest', 'pas-une-adresse');
  await page.click('#dv_go');
  await expect(page.locator('#dv_msg')).toContainText('adresse e-mail valide');
  await page.fill('#dv_dest', 'client@exemple.fr');
  await page.check('#dv_cp');
  await page.click('#dv_go');
  await expect(page.locator('#dv_msg')).toContainText('E-mail envoyé à client@exemple.fr', { timeout: 30_000 });
  await expect(page.locator('#dv_msg')).toContainText('copie');
  expect(envoi.to).toBe('client@exemple.fr');
  expect(envoi.filename).toBe('Devis-D-2026-001.pdf');
  expect(Buffer.from(envoi.pdf.slice(0, 8), 'base64').toString().startsWith('%PDF')).toBe(true);
  expect(envoi.copie).toBe(true);
  await expect(page.locator('#dv_env')).toBeHidden();
  // Erreur du service : message clair et repli « Ou ouvrir ma messagerie »
  await page.unroute('**/functions/v1/envoyer-email');
  await page.route('**/functions/v1/envoyer-email', (r) => r.request().method() === 'OPTIONS'
    ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'ok' })
    : r.fulfill({ status: 502, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"erreur":"smtp"}' }));
  await page.click('#dv_mail');
  await page.click('#dv_go');
  await expect(page.locator('#dv_msg')).toContainText('n’a pas pu partir', { timeout: 30_000 });
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#dv_mlt')]);
  expect(dl2.suggestedFilename()).toBe('Devis-D-2026-001.pdf');
  const mail = await page.evaluate(() => window.LIENS[0]);
  expect(mail).toMatch(/^mailto:client%40exemple\.fr\?subject=Devis%20D-2026-001/);
  await page.unroute('**/functions/v1/envoyer-email');
  // WhatsApp : numéro martiniquais converti avec l'indicatif 596
  await page.click('#dv_wa');
  await page.fill('#dv_dest', '0696 12 34 56');
  await Promise.all([page.waitForEvent('download'), page.click('#dv_go')]);
  expect(await page.evaluate(() => window.LIENS[1])).toMatch(/^https:\/\/wa\.me\/596696123456\?text=Bonjour%20Client%20Visionneuse/);
  // « Modifier » : on reste dans « Mes documents » et on modifie sur place
  await page.click('#dv_mod');
  await expect(page.locator('#es_tabs [data-es="docs"]')).toHaveClass(/on/);
  await expect(page.locator('#ed')).toBeVisible();
  await expect(page.locator('#go')).toBeVisible();
  await expect(page.locator('#nw')).toBeHidden();
  await expect(page.locator('#cli')).toHaveValue('Client Visionneuse');
  await expect(page.locator('#cli')).toBeHidden(); // client choisi dans la liste
  await choisirCli(page, 'Client Modifié');
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await page.click('#ed_x');
  await expect(page.locator('#ed')).toBeHidden();
  await expect(page.locator('#dv')).toBeVisible();
  await expect(page.locator('#dv_s')).toContainText('Client Modifié');
  await expect(page.locator('#dl .item')).toHaveCount(1);
  // « Fermer » range le document affiché
  await page.click('#dv_x');
  await expect(page.locator('#dv')).toBeHidden();
  await expect(page.locator('#dl .item.sel')).toHaveCount(0);
  await page.click('#es_tabs [data-es="doc"]');
  await expect(page.locator('#cli')).toHaveValue('Brouillon en cours');
  await page.click('#es_tabs [data-es="abo"]');
  await expect(page.locator('#abo')).toBeVisible();
  await expect(page.locator('#abo')).toContainText('Essai gratuit : 5 jours restants');
  await expect(page.locator('#abo [data-payer]')).toHaveCount(3);
  await page.goto('/#accueil');
  await expect(page.locator('#acc_moi')).toBeVisible();
  await expect(page.locator('#acc_pub')).toBeHidden();
  await expect(page.locator('#ab_t')).toHaveText('Bonjour, Entreprise Test Claude');
  await expect(page.locator('#ab_s')).toHaveText(/^[A-Z][a-zé]+ \d+ /);
  await expect(page.locator('#acc_tarifs')).toBeHidden();
  await expect(page.locator('#v-accueil [data-payer]:visible')).toHaveCount(0);
  await expect(page.locator('#aide_c')).toBeVisible();
  await expect(page.locator('#aide_l')).not.toContainText('premier devis');
  await expect(page.locator('#aide_l')).not.toContainText('formule');
  await page.locator('#aide_l [data-es-go="ent"]').click();
  await expect(page).toHaveURL(/#espace$/);
  await expect(page.locator('#e_nom')).toBeVisible();
  await page.goto('/#accueil');
  await expect(page.locator('#acc_band a.btn')).toHaveCount(0);
  // La présentation reste accessible depuis « Mon accueil »
  await page.click('#acc_moi a[href="#presentation"]');
  await expect(page.locator('#acc_pub h1')).toBeVisible();
  await expect(page.locator('#acc_moi')).toBeHidden();
  await expect(page.locator('#acc_band')).toBeHidden();
  await page.click('#h_cta');
  await expect(page).toHaveURL(/#espace$/);
  // Sans clé Stripe : « non configuré » ; avec la clé de test : une page de paiement Stripe
  const r = await page.evaluate(async () => { const x = await SB.functions.invoke('stripe-paiement', { body: { action: 'checkout', formule: 'pro' } });
    if (x.data) return x.data.url ? 'url:' + x.data.url.slice(0, 32) : 'erreur:' + x.data.erreur;
    try { return 'erreur:' + (await x.error.context.json()).erreur; } catch (e) { return 'erreur:' + x.error.message; } });
  expect(r).toMatch(/^(erreur:stripe_non_configure|url:https:\/\/checkout\.stripe\.com)/);
  await page.goto('/#marches');
  await page.selectOption('#m_t', 'tous');
  await expect(page.locator('#m_l .item').first()).toBeVisible();
});

test('factures et avoirs : numéros sans trou, émission, avoir', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  const emettre = async () => { await page.click('#em'); await expect(page.locator('#em')).toContainText('Confirmer'); await page.click('#em'); };
  // La base refuse une facture sans devis
  const sd = await page.evaluate(async () => (await SB.from('documents').insert({ entreprise_id: E.id, type: 'facture', numero: 'BR-TESTSANSDEVIS', total_ht: 0, total_tva: 0, total_ttc: 0 })).error?.message || '');
  expect(sd).toContain('devis_requis');
  // Facture en brouillon (depuis un devis) : pas de numéro tant qu'elle n'est pas émise
  await facturerDevis(page, async () => {
    await choisirCli(page, 'Client Facture', { siren: '123456789' });
    await page.check('#alq');
    await unLot(page); await page.locator('#cat .item').first().click();
  });
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await expect(page.locator('#num')).toHaveValue('');
  await expect(page.locator('#sheet')).toContainText('FACTURE — BROUILLON');
  // La base refuse d'émettre sans passer par la numérotation
  const err = await page.evaluate(async () => (await SB.from('documents').update({ statut: 'envoye' }).eq('id', CUR.id)).error?.message || '');
  expect(err).toContain('emission_requise');
  await emettre();
  await expect(page.locator('#ed')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001');
  // Deuxième facture, émise directement : numéro suivant
  await facturerDevis(page, async () => {
    await choisirCli(page, 'Client Deux');
    await unLot(page); await page.locator('#cat .item').first().click();
  });
  await emettre();
  await expect(page.locator('#ed')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-002');
  // Factures émises : verrouillées, impossibles à supprimer
  // Un seul dossier « Chantiers » : les 2 devis et leurs 2 factures
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toHaveClass(/on/);
  await expect(page.locator('#dl .item')).toHaveCount(4);
  await expect(page.locator('#dl .item', { hasText: /F-2026-00[12]/ })).toHaveCount(2);
  await expect(page.locator('#dl .item.sub')).toHaveCount(0);
  await expect(page.locator('#dl [data-r]')).toHaveCount(0);
  await page.locator('#dl .item', { hasText: 'F-2026-001' }).locator('[data-o]').click();
  await expect(page.locator('#dv_del')).toBeHidden();
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001');
  await expect(page.locator('#dv_s')).toContainText('Autoliquidation : TVA due par le preneur assujetti');
  await expect(page.locator('#dv_s')).toContainText('SIREN 123456789');
  await expect(page.locator('#dv_s')).toContainText('Nature de l’opération : prestation de services.');
  await expect(page.locator('#dv_mod')).toBeHidden();
  // PDF de la facture émise : Factur-X seulement si l'entreprise a son SIRET, son adresse et son n° de TVA
  await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#dv_pdf')]);
  await expect(page.locator('#dv_msg')).toContainText('PDF simple');
  await expect(page.locator('#dv_msg')).toContainText('TVA intracommunautaire');
  await page.evaluate(async () => { const o = { siret: '12345678900012', adresse: '10 avenue du Test, 97200 Fort-de-France', tva_intra: 'FR32123456789' }; await SB.from('entreprises').update(o).eq('id', E.id); Object.assign(E, o); });
  await page.click('#dv_x');
  await page.locator('#dl .item', { hasText: 'F-2026-001' }).locator('[data-o]').click();
  const [fx] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#dv_pdf')]);
  await expect(page.locator('#dv_msg')).toContainText('Factur-X incluse');
  const pdf = require('fs').readFileSync(await fx.path()).toString('latin1');
  expect(pdf).toContain('factur-x.xml');
  expect(pdf).toContain('<pdfaid:part>3</pdfaid:part>');
  expect(pdf).toContain('<fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>');
  // Depuis « Nouveau document » : facture rattachée à un devis accepté, avenant et avoir rattachés à une facture émise
  const rattacher = async (type, num) => {
    await page.click('#es_tabs [data-es="doc"]');
    await page.selectOption('#type', type);
    await expect(page.locator('#rat')).toBeVisible();
    await expect(page.locator('#lots')).toBeHidden();
    if (num) await page.selectOption('#rat_s', await page.locator('#rat_s option', { hasText: num }).getAttribute('value'));
    await page.click('#rat_go');
  };
  await rattacher('Facture');
  await expect(page.locator('#rat_s')).toHaveCount(0);
  await expect(page.locator('#dv_t')).toContainText('Devis D-2026-00');
  await expect(page.locator('#dv_msg')).toContainText('Facturation du devis');
  await expect(page.locator('#dv_suivi')).toBeVisible();
  await rattacher('Avenant', 'F-2026-001');
  await expect(page.locator('#ed')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#ed_t')).toContainText('Avenant n° 1 — facture F-2026-001');
  await expect(page.locator('#type')).toHaveValue('Devis');
  await expect(page.locator('#mo')).toBeVisible({ timeout: 15_000 }); await page.click('#mo .chp-x');
  await page.click('#ed_x');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001');
  await rattacher('Avoir', 'F-2026-001');
  await expect(page.locator('#ed')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#type')).toHaveValue('Avoir');
  await expect(page.locator('#sheet')).toContainText('Avoir sur la facture n° F-2026-001');
  await expect(page.locator('#sheet .avo-ref')).toContainText('Nouveau montant de la facture : 0,00');
  // Comme un avenant : seulement le rappel de la facture, les lignes reprises et les totaux
  await expect(page.locator('#avo_rec')).toBeVisible();
  await expect(page.locator('#avo_t')).toHaveText('Rappel de la facture F-2026-001');
  await expect(page.locator('#lines .p-q').first()).toBeHidden();
  await expect(page.locator('#avo_rec')).toContainText(/Client\s*Client/);
  await expect(page.locator('#doc_c')).toBeHidden(); await expect(page.locator('#cat_c')).toBeHidden(); await expect(page.locator('#reg')).toBeHidden();
  await expect(page.locator('#lines_c')).toBeVisible(); await expect(page.locator('#tot_c')).toBeVisible();
  expect(await page.locator('#lines .line:not(.part)').count()).toBeGreaterThan(0);
  // Plus que la facture : refusé
  await page.click('[data-avo="libre"]');
  await page.locator('#lines [data-p]').last().fill('99999');
  await emettre();
  await expect(page.locator('#em')).toHaveText('Montant supérieur au reste de la facture', { timeout: 15_000 });
  await page.locator('#lines .line:not(.part) [data-d]').last().click();
  await expect(page.locator('#em')).not.toHaveText('Montant supérieur au reste de la facture', { timeout: 5_000 });
  await emettre();
  await expect(page.locator('#ed')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#dv_t')).toHaveText('Avoir A-2026-001');
  await expect(page.locator('#dv_s')).toContainText('AVOIR A-2026-001');
  await expect(page.locator('body')).not.toHaveClass(/avo-ed/);
  await expect(page.locator('#dv_s')).toContainText('Avoir sur la facture n° F-2026-001');
  await expect(page.locator('#dv_s')).toContainText('-');
  // Comme l'avenant : devis d'origine, montant de la facture, cet avoir, nouveau montant de la facture
  await expect(page.locator('#dv_s .avo-ref')).toContainText(/Selon devis n° D-2026-00\d/);
  await expect(page.locator('#dv_s .avo-ref')).toContainText(/Montant de la facture : [\d\s,]+€ HT · cet avoir : −[\d\s,]+€ HT/);
  await expect(page.locator('#dv_s .avo-ref')).toContainText(/Nouveau montant de la facture : [\d\s,]+€ HT \([\d\s,]+€ TTC\)/);
  await expect(page.locator('#dv_s')).toContainText('Les autres conditions de la facture n° F-2026-001 restent inchangées.');
  // Dossier « Chantiers » : 2 devis, 2 factures et l'avoir
  await expect(page.locator('#dl .item')).toHaveCount(5);
  await expect(page.locator('#dl .item', { hasText: 'Avoir A-2026-001' })).toHaveCount(1);
  await expect(page.locator('#dv_del')).toBeHidden();
  // Mes données : copie complète téléchargeable
  await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#cpt_e')).toBeVisible();
  const [exp] = await Promise.all([page.waitForEvent('download'), page.click('#cpt_e [data-cp="export"]')]);
  const donnees = JSON.parse(require('fs').readFileSync(await exp.path(), 'utf8'));
  expect(donnees.compte.email).toMatch(/^test\.batidoc\./);
  expect(donnees.documents.length).toBe(5);
  // Suppression du compte par l'utilisateur, factures émises comprises
  const mail = await page.evaluate(() => S.user.email);
  await page.click('#cpt_e [data-cp="ouvrir"]');
  await page.fill('#cpt_e .cp-pw', 'mauvais-mot-de-passe');
  await page.fill('#cpt_e .cp-ok', 'supprimer');
  await page.click('#cpt_e [data-cp="go"]');
  await expect(page.locator('#cpt_e .cp-msg')).toHaveText('Mot de passe incorrect.');
  await page.fill('#cpt_e .cp-pw', MDP);
  await page.click('#cpt_e [data-cp="go"]');
  await expect(page).toHaveURL(/#accueil$/, { timeout: 30_000 });
  nouveaux.splice(nouveaux.indexOf(page), 1);
  const r = await page.evaluate(async ([m, pw]) => (await SB.auth.signInWithPassword({ email: m, password: pw })).error?.message || 'connecté', [mail, MDP]);
  expect(r).not.toBe('connecté');
});

test('facturation d’un devis : acompte, situation avec retenue de garantie, solde', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  const emettre = async () => { await page.click('#em'); await expect(page.locator('#em')).toContainText('Confirmer'); await page.click('#em'); };
  const voir = async (num) => { await (await trouver(page, num)).locator('[data-o]').click(); await expect(page.locator('#dv')).toBeVisible(); await expect(page.locator('#dv_t')).toContainText(num); };
  // Devis : 1 000 € + 500 € HT, TVA 8,5 %
  await choisirCli(page, 'Client Chantier', null, 'Villa Test');
  await page.click('#part'); await page.fill('[data-n="0"]', 'Gros œuvre');
  await page.click('#free'); await page.fill('[data-p="1"]', '1000');
  await page.click('#free'); await page.fill('[data-p="2"]', '500');
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await voir('D-2026-001');
  // La partie est enregistrée en ligne et réaffichée avec son sous-total
  await expect(page.locator('#dv_s tr.ptl')).toHaveText('1. Gros œuvre');
  await expect(page.locator('#dv_s tr.sst')).toHaveText(/Sous-total Gros œuvre\s*1\s500,00/);
  await expect(page.locator('#dv_suivi')).toContainText('Facturation du devis');
  await expect(page.locator('#dv_suivi')).toContainText(/1\s627,50/);
  await accepter(page);
  // Facture d'acompte, choix « toutes les prestations » : la facture sort directement (enregistrée et affichée), sans l'éditeur
  await page.click('[data-sv="acompte"]'); await page.fill('#sv_pct', '30'); await page.check('[name="sv_mode"][value="tout"]'); await page.click('[data-sv="acompte_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#ed')).toBeHidden();
  await expect(page.locator('#es_tabs [data-es="docs"]')).toHaveClass(/on/);
  await expect(page.locator('#dv_msg')).toContainText('Facture d’acompte de 30 % prête');
  await expect(page.locator('#dv_s')).toContainText('Acompte 30 % : ');
  await expect(page.locator('#dv_s')).toContainText(/450,00/);
  await expect(page.locator('#dv_em')).toBeVisible();
  // On la supprime (brouillon) pour en faire une sur une seule ligne
  await page.click('#dv_del'); await page.click('#dv_delok');
  await expect(page.locator('#dv')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#dl')).not.toContainText('(à émettre)', { timeout: 15_000 });
  await voir('D-2026-001');
  // Facture d'acompte de 30 % sur une seule ligne, émise depuis la facture affichée
  await page.click('[data-sv="acompte"]'); await page.fill('#sv_pct', '30'); await page.click('[data-sv="acompte_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText('Acompte de 30 % sur le devis n° D-2026-001');
  await page.click('#dv_em'); await expect(page.locator('#dv_em')).toContainText('Confirmer'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte F-2026-001', { timeout: 15_000 });
  await expect(page.locator('#dv_msg')).toContainText('Facture émise 🔒 F-2026-001');
  await expect(page.locator('#dv_em')).toBeHidden();
  await voir('D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText(/Acomptes facturés\s*488,25/);
  // Situation n° 1 : saisie dans le devis (50 % de la première ligne, retenue 5 %, 100 € d'acompte déduits), puis la facture sort directement
  await page.click('[data-sv="situation"]');
  const si = page.locator('#sv_si');
  await expect(si).toBeVisible();
  await expect(si.locator('.si-l')).toHaveCount(2);
  await expect(si.locator('.si-t')).toHaveText('Gros œuvre');
  await expect(si.locator('.si-l').first()).toContainText('mois passé 0 %');
  await page.click('[data-sv="situation_ok"]');
  await expect(page.locator('#si_msg')).toHaveText('Indiquez l’avancement de ce mois-ci sur au moins une ligne.');
  await page.fill('#si_c1', '50');
  await expect(page.locator('#si_m1')).toHaveValue('50');
  await page.fill('#si_rg', '5'); await page.fill('#si_acd', '100');
  await page.click('[data-sv="situation_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#ed')).toBeHidden();
  await expect(page.locator('#dv_msg')).toContainText('Situation de travaux n° 1 prête');
  await expect(page.locator('#dv_s')).toContainText(/Date d’exécution des travaux : Travaux exécutés jusqu’au \d\d\/\d\d\/2026/);
  await expect(page.locator('#dv_s')).toContainText(/travaux réalisés à ce jour : 500,00\s€ HT \(33,3 %\)/);
  await expect(page.locator('#dv_s')).toContainText(/Retenue de garantie 5 %\s*-27,13/);
  await expect(page.locator('#dv_s')).toContainText(/Net à payer\s*415,37/);
  await expect(page.locator('#dv_s')).toContainText('loi n° 71-584 du 16 juillet 1971');
  await expect(page.locator('#es_tabs [data-es="docs"]')).toHaveClass(/on/);
  await page.click('#dv_em'); await expect(page.locator('#dv_em')).toContainText('Confirmer'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 F-2026-002', { timeout: 15_000 });
  await voir('D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText(/situation n° 1\)\s*500,00/);
  // Facture de solde : tout à 100 %, reste des acomptes déduit, même retenue
  // Choix de l'utilisateur : la facture de solde sort directement (enregistrée puis affichée)
  await page.click('[data-sv="finale"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture de solde (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#ed')).toBeHidden();
  await expect(page.locator('#dv_msg')).toContainText('Facture de solde prête');
  await expect(page.locator('#dv_s')).toContainText('Mois passé');
  await expect(page.locator('#dv_s')).toContainText(/Retenue de garantie 5 %/);
  await expect(page.locator('#dv_s')).toContainText(/Net à payer\s*642,50/);
  // Pour la corriger avant de l'émettre : « Modifier » (acompte déduit, avancements repris)
  await page.click('#dv_mod');
  await expect(page.locator('#acd')).toHaveValue('388.25');
  await expect(page.locator('#cat_c')).toBeHidden();
  await expect(page.locator('#lm1')).toHaveValue('50');
  await expect(page.locator('#la1')).toHaveValue('100');
  await expect(page.locator('#rg')).toHaveValue('5');
  await expect(page.locator('#ht')).toHaveText(/1\s000,00/);
  await emettre();
  await expect(page.locator('#ed')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#dv_t')).toHaveText('Facture de solde F-2026-003');
  await voir('D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText('Devis entièrement facturé');
  await expect(page.locator('#dv_suivi [data-sv]:not([data-sv="avenant"])')).toHaveCount(0);
  await dossier(page, 'factures');
  await expect(page.locator('#dl')).toContainText('Facture d’acompte F-2026-001');
  await expect(page.locator('#dl')).toContainText('Situation n° 1 F-2026-002');
  await expect(page.locator('#dl')).toContainText('Facture de solde F-2026-003');
  // Retenue de garantie : 27,13 € (situation) + 54,25 € (solde), date de réception, libération, retenue reçue en deux fois
  await expect(page.locator('#rgl')).toBeVisible();
  await expect(page.locator('#rgl')).toContainText(/Retenue totale\s*81,38/);
  await expect(page.locator('#rgl')).toContainText('Indiquez la date de réception des travaux');
  await expect(page.locator('#rgl [data-rgl="mail"]')).toHaveCount(0);
  await page.fill('#rg_rec', '2025-11-02'); await page.click('[data-rgl="rec"]');
  await expect(page.locator('#rg_msg')).toHaveText('Date de réception enregistrée.');
  await expect(page.locator('#rgl .pay-e')).toHaveText('🔔 Libérable depuis le 02/11/2026');
  await expect(page.locator('#rgl [data-rgl="mail"]')).toBeVisible();
  const lettre = await page.evaluate(() => texteLiberation(RGL));
  expect(lettre).toContain('réceptionnés le 02/11/2025');
  expect(lettre).toMatch(/retenue de garantie de 81,38\s€ \(factures n° F-2026-002, F-2026-003\)/);
  expect(lettre).toContain('loi n° 71-584 du 16 juillet 1971');
  await expect(page.locator('#paie')).toContainText(/Retenues de garantie à récupérer \(1 chantier\)\s*81,38/);
  await expect(page.locator('#paie')).toContainText('Retenue libérable · devis D-2026-001');
  await page.fill('#rg_m', '50'); await page.click('[data-rgl="ok"]');
  await expect(page.locator('#rg_msg')).toHaveText('Retenue reçue enregistrée.');
  await expect(page.locator('#rgl')).toContainText(/Déjà reçue\s*50,00/);
  await expect(page.locator('#rgl')).toContainText(/Reste à récupérer\s*31,38/);
  await page.fill('#rg_m', '40'); await page.click('[data-rgl="ok"]');
  await expect(page.locator('#rg_msg')).toContainText('dépasse le reste de la retenue');
  await page.fill('#rg_m', '31.38'); await page.click('[data-rgl="ok"]');
  await expect(page.locator('#rgl .pay-e')).toHaveText('✅ Retenue récupérée');
  await expect(page.locator('#rgl .sv-f li')).toHaveCount(3);
  await expect(page.locator('#paie')).not.toContainText('Retenues de garantie');
  // La retenue reçue ne change pas le paiement de la facture, qui l'affiche comme reçue
  await voir('F-2026-002');
  await expect(page.locator('#dv_pay')).toContainText(/Déjà payé\s*0,00/);
  await expect(page.locator('#dv_pay')).toContainText(/Retenue de garantie de 27,13\s€ : reçue/);
  await voir('D-2026-001');
  // Le devis facturé ne peut plus être supprimé
  await expect(page.locator('#dv_del')).toBeHidden();
  // Dossier du chantier : le devis puis ses 3 factures
  await expect(page.locator('#dl .item')).toHaveCount(4);
  await expect(page.locator('#dl .item').first()).toContainText('D-2026-001');
  // Factur-X de la situation : retenue et acompte déduit dans le fichier
  await page.evaluate(async () => { const o = { siret: '12345678900012', adresse: '10 avenue du Test, 97200 Fort-de-France', tva_intra: 'FR32123456789' }; await SB.from('entreprises').update(o).eq('id', E.id); Object.assign(E, o); });
  await voir('F-2026-002');
  await expect(page.locator('#dv_s')).toContainText('Situation de travaux n° 1');
  await expect(page.locator('#dv_s')).toContainText(/Net à payer\s*415,37/);
  const xml = await page.evaluate(() => fxDonnees(DVF).xml);
  expect(xml).toContain('<ram:TotalPrepaidAmount>100.00</ram:TotalPrepaidAmount>');
  expect(xml).toContain('<ram:DuePayableAmount>442.50</ram:DuePayableAmount>');
  expect(xml).toContain('Retenue de garantie de 5 %');
  expect(xml).toContain('<ram:Name>Gros œuvre — Prestation (avancement cumulé 50 %)</ram:Name>');
  const [fx] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#dv_pdf')]);
  await expect(page.locator('#dv_msg')).toContainText('Factur-X incluse');
  if (process.env.FX_OUT) require('fs').copyFileSync(await fx.path(), process.env.FX_OUT);
});

test('avenants : travaux en plus et en moins, facturés avec le devis (situation, solde, avenant après le solde)', async ({ page }) => {
  test.setTimeout(180_000);
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  const emettre = async () => { await page.click('#em'); await expect(page.locator('#em')).toContainText('Confirmer'); await page.click('#em'); };
  const voir = async (num) => { await (await trouver(page, num)).locator('[data-o]').click(); await expect(page.locator('#dv')).toBeVisible(); await expect(page.locator('#dv_t')).toContainText(num); };
  // Choix de l'utilisateur : un avenant se fait depuis une facture émise (bouton dans le cadre « Avenants » de la facture)
  const avenant = async (n, fac) => {
    await page.click('[data-sa="creer"]');
    await expect(page.locator('#ed')).toBeVisible();
    await expect(page.locator('#ed_t')).toHaveText('Avenant n° ' + n + ' — facture ' + fac);
    // La feuille plus / moins-value s'ouvre directement, en-tête figé ; on la ferme pour la suite du test
    await expect(page.locator('#mo .mo-h')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('#mo .mo-h')).toHaveCSS('position', 'sticky');
    // Avenant : ni la carte « Tâches » ni le catalogue, seulement la feuille plus / moins-value
    await expect(page.locator('#cat_c')).toBeHidden(); await expect(page.locator('#doc_c')).toBeHidden();
    await expect(page.locator('#mo_go')).toBeAttached();
    await expect(page.locator('#type_i')).toBeHidden();
  };
  // Devis 1 000 € HT : plus de bouton d'avenant dans le devis
  await choisirCli(page, 'Client Avenant', null, 'Villa Avenant');
  await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '1000');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await voir('Devis D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText('Facturation du devis');
  await expect(page.locator('[data-sv="avenant"], [data-sa="creer"]')).toHaveCount(0);
  await expect(page.locator('#dv_avn')).toBeHidden();
  await accepter(page);
  // Facture d'acompte de 30 %, émise : cadre « Avenants » dans la facture
  await page.click('[data-sv="acompte"]'); await page.fill('#sv_pct', '30'); await page.click('[data-sv="acompte_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte (à émettre)', { timeout: 15_000 });
  await page.click('#dv_em'); await expect(page.locator('#dv_em')).toContainText('Confirmer'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte F-2026-001', { timeout: 15_000 });
  await expect(page.locator('#dv_avn')).toContainText('Créer un avenant');
  // Avenant n° 1 : + 300 € et - 100 €
  await avenant(1, 'F-2026-001');
  await expect(page.locator('#lines .line')).toHaveCount(0);
  await pvLibre(page, '300');
  // « − Travaux en moins » : les prestations du devis sont proposées ; ici, un autre travail en moins écrit à la main
  await page.click('#mo_go');
  await expect(page.locator('#mo .mo-it')).toHaveCount(1);
  await expect(page.locator('#mo .mo-lot:not(.mo-nl):not(.mo-new) .mo-lt')).toContainText('Travaux');
  await expect(page.locator('#mo .mo-lot').first()).toHaveClass(/mo-nl/);
  await expect(page.locator('#mo .mo-it')).toContainText('Au marché 1 u');
  await expect(page.locator('#mo .mo-it')).toContainText(/Prix unitaire 1\s000,00\s€ HT/);
  await expect(page.locator('#mo .mo-m')).toHaveText(/soit 1\s000,00\s€ HT en moins ou en plus/);
  await expect(page.locator('#mo [data-moi]')).toHaveText(['− Déduire', '+ Ajouter']);
  await expect(page.locator('#mo .mo-rec')).toContainText('Plus-values');
  // « − Déduire » sur la vraie prestation du devis : ligne « En moins » négative, comptée dans les moins-values
  await page.click('#mo [data-moi][data-sg="-"]');
  await expect(page.locator('#mo .mo-rec')).toContainText(/Moins-values −1\s000,00\s€ HT/);
  expect(await page.evaluate(() => L.filter(l => l.q < 0).map(l => [/^En moins : /.test(l.l), l.q, l.p]))).toEqual([[true, -1, 1000]]);
  await page.evaluate(() => { L = L.filter(l => !(l.q < 0) && !/^Moins-value/.test(l.l)); lines(); rendreMoins(); });
  await page.click('#mo [data-mof="n:Supplément"]');
  await page.fill('#mof_l', 'peinture'); await page.fill('#mof_p', '100'); await page.click('#mo [data-mofa="-"]');
  await page.click('#mo .chp-x');
  await expect(page.locator('#lines_c')).toBeHidden(); await expect(page.locator('#tot_c')).toBeHidden();
  await expect(page.locator('#av_rec')).toContainText('peinture');
  await expect(page.locator('#sheet')).toContainText(/Nouveau montant des travaux : 1\s200,00/);
  await expect(page.locator('#sheet')).toContainText('Suite à la facture n° F-2026-001');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await expect(page.locator('#num')).toHaveValue('D-2026-001-A1');
  await page.click('#ed_x');
  await expect(page.locator('#dv_t')).toHaveText('Avenant D-2026-001-A1');
  await expect(page.locator('#dv_s h3')).toContainText('AVENANT D-2026-001-A1');
  await expect(page.locator('#dv_s')).toContainText('Suite à la facture n° F-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText('Fait depuis la facture F-2026-001');
  // Rangé dans le dossier du chantier : devis, avenant, puis factures
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toHaveClass(/on/);
  const ordre = await page.locator('#dl .item > span:first-child').allInnerTexts();
  expect(ordre.map(x => x.split('\n')[0].replace('🔒 ', '').replace(/ ✅.*| ·.*/, ''))).toEqual(['Devis D-2026-001', 'Avenant D-2026-001-A1', 'Facture d’acompte F-2026-001']);
  await page.click('[data-sv="depuis"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture d’acompte F-2026-001');
  await expect(page.locator('#dv_avn')).toContainText(/Avenant n° 1 · à facturer\s*\+217,00/);
  await expect(page.locator('#dv_avn')).toContainText('sera ajouté à la prochaine situation de travaux');
  // La base refuse un avenant d'avenant
  const err = await page.evaluate(async () => { const a = (await SB.from('documents').select('id').eq('numero', 'D-2026-001-A1').single()).data;
    return (await SB.from('documents').insert({ entreprise_id: E.id, type: 'devis', numero: 'AV-TEST', avenant_de: a.id, total_ht: 0, total_tva: 0, total_ttc: 0 })).error?.message || ''; });
  expect(err).toContain('avenant_sans_devis');
  await voir('Devis D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText(/Avenant n° 1\s*\+217,00/);
  await expect(page.locator('#dv_suivi')).toContainText(/Montant du marché TTC\s*1\s302,00/);
  // Situation n° 1 : les lignes de l'avenant s'ajoutent sous « Avenant n° 1 »
  await page.click('[data-sv="situation"]');
  await expect(page.locator('#sv_si .si-l')).toHaveCount(3);
  await expect(page.locator('#sv_si .si-t')).toHaveText(['Travaux', 'Avenant n° 1 — Supplément']);
  await page.fill('#si_c1', '50'); await page.fill('#si_c3', '100'); await page.fill('#si_m4', '100');
  await expect(page.locator('#si_c4')).toHaveValue('100');
  await page.click('[data-sv="situation_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText(/700,00/);
  await page.click('#dv_em'); await expect(page.locator('#dv_em')).toContainText('Confirmer'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 F-2026-002', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText('Avenant n° 1');
  await expect(page.locator('#dv_avn')).toContainText('Avenant n° 1 · facturé');
  // Avenant facturé : plus modifiable ni supprimable
  const err2 = await page.evaluate(async () => { const a = (await SB.from('documents').select('id').eq('numero', 'D-2026-001-A1').single()).data;
    return (await SB.from('lignes_document').insert({ document_id: a.id, position: 9, designation: 'Ajout', unite: 'u', quantite: 1, prix_unitaire: 1 })).error?.message || ''; });
  expect(err2).toContain('avenant_facture');
  // Solde : le reste du devis (500 €), l'avenant est déjà facturé à 100 %
  await voir('Devis D-2026-001');
  await page.click('[data-sv="finale"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture de solde (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText(/Total HT\s*500,00/);
  await page.click('#dv_em'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Facture de solde F-2026-003', { timeout: 15_000 });
  // Avenant n° 2 depuis la facture de solde, puis « Facturer l'avenant » dans la facture
  await avenant(2, 'F-2026-003');
  await pvLibre(page, '80');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await expect(page.locator('#num')).toHaveValue('D-2026-001-A2');
  await page.click('#ed_x');
  await page.click('[data-sv="depuis"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture de solde F-2026-003');
  await expect(page.locator('#dv_avn')).toContainText('Avenant n° 2 · à facturer');
  await page.click('[data-sa="facturer"]');
  await expect(page.locator('#dv_t')).toHaveText('Facture (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText(/Total HT\s*80,00/);
  await page.click('#dv_em'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-004', { timeout: 15_000 });
  await expect(page.locator('#dv_avn [data-sa="facturer"]')).toHaveCount(0);
  await voir('Devis D-2026-001');
  await expect(page.locator('#dv_suivi')).toContainText('Devis entièrement facturé');
  await expect(page.locator('#dv_suivi [data-sv="avfin"]')).toHaveCount(0);
  // Suppression refusée pour un avenant facturé
  await dossier(page, 'factures');
  await page.locator('#dl .item', { hasText: 'Avenant D-2026-001-A1' }).locator('[data-o]').click();
  await expect(page.locator('#dv_t')).toHaveText('Avenant D-2026-001-A1');
  await page.click('#dv_del'); await page.click('#dv_delok');
  await expect(page.locator('#dv_msg')).toContainText('Cet avenant est déjà facturé');
  await expect(page.locator('#dl .item', { hasText: 'Avenant D-2026-001-A1' })).toHaveCount(1);
});

test('signature du devis en ligne : lien, signature du client sans compte, verrouillage, refus', async ({ page, browser }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  const voir = async (num) => { await (await trouver(page, num)).locator('[data-o]').click(); await expect(page.locator('#dv')).toBeVisible(); await expect(page.locator('#dv_t')).toContainText(num); };
  const devis = async (cli) => { await page.click('#es_tabs [data-es="doc"]'); await page.click('#nw'); await page.selectOption('#type', 'Devis'); await choisirCli(page, cli); await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '200'); await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 }); };
  const creerLien = async () => { await page.click('[data-sg="creer"]'); await expect(page.locator('#dv_sig')).toContainText('en attente de signature'); return page.evaluate(() => lienSignature(SIGL.code)); };
  await devis('Client Signature');
  await voir('D-2026-001');
  await expect(page.locator('#dv_sig')).toContainText('Faire signer en ligne');
  await expect(page.locator('#sg_part')).toBeChecked();
  const lien = await creerLien();
  expect(lien).toMatch(/\?signer=[0-9a-f]{36}$/);
  // Envoyé en signature : l'état est écrit sur le devis, dans le dossier « Chantiers » (pas encore de facture)
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toHaveClass(/on/);
  await expect(page.locator('#dl .item', { hasText: 'D-2026-001' })).toContainText('en signature');
  await expect(page.locator('#dl .item', { hasText: 'Facture' })).toHaveCount(0);
  await expect(page.locator('#dv_etat')).toContainText('Envoyé au client');
  // Le client ouvre le lien, sans compte
  const ctx = await browser.newContext(); const cl = await ctx.newPage();
  await cl.goto(lien.replace(/^https?:\/\/[^/]+\/(batidoc\/)?/, '/'));
  await expect(cl.locator('#v-signer')).toBeVisible();
  await expect(cl.locator('#sg_c')).toContainText('Devis n° D-2026-001');
  await expect(cl.locator('#sg_c')).toContainText('Entreprise Test Claude');
  await expect(cl.frameLocator('.sg-doc').locator('body')).toContainText('DEVIS D-2026-001');
  await expect(cl.locator('#sg_c')).toContainText('Droit de rétractation');
  await cl.click('#sg_go');
  await expect(cl.locator('#sg_m')).toContainText('nom et prénom');
  await cl.fill('#sg_nom', 'Marie Cliente'); await cl.check('#sg_ok');
  await cl.click('#sg_go');
  await expect(cl.locator('#sg_m')).toContainText('Signez dans le cadre');
  const bx = await cl.locator('#sg_cv').boundingBox();
  await cl.mouse.move(bx.x + 20, bx.y + 40); await cl.mouse.down();
  for (let i = 1; i <= 12; i++) await cl.mouse.move(bx.x + 20 + i * 15, bx.y + 40 + (i % 2 ? 50 : 0));
  await cl.mouse.up();
  await cl.click('#sg_go');
  await expect(cl.locator('#sg_c')).toContainText('Ce devis a été signé', { timeout: 15_000 });
  await expect(cl.locator('#sg_c')).toContainText('Marie Cliente');
  // L'entreprise est prévenue par e-mail (fonction emails-auto appelée par la base ; adresse @example.com : rien n'est vraiment envoyé)
  await expect.poll(async () => page.evaluate(async () => (await SB.from('signatures_devis').select('notifie_le').eq('document_id', DVI).eq('statut', 'signe').maybeSingle()).data?.notifie_le || ''), { timeout: 30_000 }).not.toBe('');
  // L'entreprise voit la signature, le devis est verrouillé
  await page.click('#dv_x'); await voir('D-2026-001');
  await expect(page.locator('#dv_sig')).toContainText('Devis signé');
  await expect(page.locator('#dv_s')).toContainText('signé électroniquement');
  await expect(page.locator('#dv_s .sig-ok img')).toHaveCount(1);
  await expect(page.locator('#dv_mod')).toBeHidden();
  await expect(page.locator('#dl')).toContainText('accepté');
  await expect(page.locator('#dv_etat')).toContainText('Signé en ligne par le client');
  await expect(page.locator('#dl .item', { hasText: 'Facture' })).toHaveCount(1);
  const verrou = await page.evaluate(async () => (await SB.from('lignes_document').delete().eq('document_id', DVI)).error?.message || '');
  expect(verrou).toContain('devis_signe');
  const sig = await page.evaluate(async () => (await SB.from('signatures_devis').select('statut,signataire,ip,empreinte').eq('document_id', DVI).eq('statut', 'signe').single()).data);
  expect(sig.signataire).toBe('Marie Cliente'); expect(sig.empreinte).toMatch(/^[0-9a-f]{64}$/);
  await expect(page.locator('#dv_del')).toBeHidden();
  const sup = await page.evaluate(async () => (await SB.from('documents').delete().eq('id', DVI)).error?.message || '');
  expect(sup).toContain('devis_signe');
  // Devis modifié après l'envoi : le lien est annulé
  await devis('Client Deux');
  await voir('D-2026-002');
  const lien2 = await creerLien();
  await page.click('#dv_mod'); await page.fill('[data-p="1"]', '250'); await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 }); await page.click('#ed_x');
  await cl.goto(lien2.replace(/^https?:\/\/[^/]+\/(batidoc\/)?/, '/'));
  await expect(cl.locator('#sg_c')).toContainText('n’est plus valable');
  // Nouveau lien, refusé par le client
  await voir('D-2026-002');
  const lien3 = await creerLien();
  await cl.goto(lien3.replace(/^https?:\/\/[^/]+\/(batidoc\/)?/, '/'));
  await cl.locator('.sg-r summary').click(); await cl.fill('#sg_mot', 'Trop cher'); await cl.click('#sg_ref');
  await expect(cl.locator('#sg_c')).toContainText('a été refusé', { timeout: 15_000 });
  await page.click('#dv_x'); await voir('D-2026-002');
  await expect(page.locator('#dv_sig')).toContainText('Devis refusé');
  await expect(page.locator('#dv_sig')).toContainText('Trop cher');
  // Refusé : toujours dans le dossier « Chantiers », pas d'avenant
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toHaveClass(/on/);
  await expect(page.locator('[data-sv="avenant"]')).toHaveCount(0);
  // Suppression : plus de croix dans la liste ; bouton « Supprimer » puis confirmation
  await expect(page.locator('#dl [data-r], #dl .x')).toHaveCount(0);
  await page.click('#dv_del');
  await expect(page.locator('#dv_delc')).toContainText('Supprimer définitivement « Devis D-2026-002 »');
  await page.click('#dv_deln');
  await expect(page.locator('#dv_delc')).toBeHidden();
  await expect(page.locator('#dv')).toBeVisible();
  await page.click('#dv_del'); await page.click('#dv_delok');
  await expect(page.locator('#dv')).toBeHidden();
  await expect(page.locator('#dl')).not.toContainText('D-2026-002');
  // Devis signé : « Créer un avenant » directement depuis le devis
  await voir('Devis D-2026-001');
  await page.click('[data-sv="avenant"]');
  await expect(page.locator('#ed_t')).toHaveText('Avenant n° 1 au devis D-2026-001');
  await expect(page.locator('#mo')).toBeVisible({ timeout: 15_000 });
  await pvLibre(page, '50');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await expect(page.locator('#num')).toHaveValue('D-2026-001-A1');
  await page.click('#ed_x');
  await expect(page.locator('#dv_t')).toHaveText('Avenant D-2026-001-A1');
  const ordre = await page.locator('#dl .item > span:first-child').allInnerTexts();
  expect(ordre.map(x => x.split('\n')[0])).toEqual(['🔒 Devis D-2026-001 ✅ accepté', 'Avenant D-2026-001-A1', 'Facture (à émettre)']);
  // Acceptation à la main : devis remis en main propre, signé sur papier
  await devis('Client Papier');
  await voir('D-2026-003');
  await expect(page.locator('#dv_etat')).toContainText('Pas encore envoyé au client');
  await expect(page.locator('#dv_suivi [data-sv="finale"]')).toHaveCount(0);
  await page.click('[data-et="env"]');
  await expect(page.locator('#dv_etat')).toContainText('Envoyé au client, en attente de sa réponse');
  // Ni facture ni avenant tant que le devis n'est pas accepté
  const refus = await page.evaluate(async () => { const d = DVF;
    const e1 = (await SB.from('documents').insert({ entreprise_id: E.id, type: 'devis', numero: 'AV-TEST', avenant_de: d.id, total_ht: 0, total_tva: 0, total_ttc: 0 })).error?.message || '';
    const e2 = (await SB.from('documents').insert({ entreprise_id: E.id, type: 'facture', numero: 'BR-TESTNONACC', devis_origine: d.id, total_ht: 0, total_tva: 0, total_ttc: 0 })).error?.message || '';
    return e1 + ' / ' + e2; });
  expect(refus).toContain('avenant_sans_facture'); expect(refus).toContain('devis_non_accepte');
  await page.fill('#et_d', '2099-01-01'); await page.click('[data-et="ok"]');
  await expect(page.locator('#et_msg')).toHaveText('La date ne peut pas être dans le futur.');
  const fut = await page.evaluate(async () => (await SB.from('documents').update({ accepte_manuel: true, accepte_le: '2099-01-01' }).eq('id', DVI)).error?.message || '');
  expect(fut).toContain('date_future');
  await page.fill('#et_d', '2026-12-01'); await page.click('[data-et="ok"]');
  // Le devis accepté devient aussitôt une facture, affichée tout de suite
  await expect(page.locator('#dv_t')).toHaveText('Facture (à émettre)', { timeout: 15_000 });
  await expect(page.locator('#dv_msg')).toContainText('Devis accepté : il est devenu cette facture');
  await expect(page.locator('#dv_s')).toContainText('FACTURE');
  await voir('D-2026-003');
  await expect(page.locator('#dv_etat')).toContainText('Accepté par le client le 01/12/2026 (indiqué à la main)');
  await expect(page.locator('#dv_suivi')).toContainText('La facture de tout le devis est prête');
  await expect(page.locator('#dv_suivi [data-sv="finale"]')).toHaveText('Voir la facture');
  await expect(page.locator('#dv_mod')).toBeHidden();
  await expect(page.locator('#dv_sig')).toBeHidden();
  await expect(page.locator('#dv_suivi [data-sv="finale"]')).toBeVisible();
  const verrou2 = await page.evaluate(async () => (await SB.from('documents').update({ notes: 'changé' }).eq('id', DVI)).error?.message || '');
  expect(verrou2).toContain('devis_signe');
  // Erreur de saisie : l'acceptation s'annule tant qu'il n'y a pas de facture
  await page.click('[data-et="annul"]');
  await expect(page.locator('#dv_etat')).toContainText('Envoyé au client');
  await expect(page.locator('#dv_mod')).toBeVisible();
  // … et la facture préparée est retirée
  expect(await page.evaluate(async () => (await SB.from('documents').select('id').eq('devis_origine', DVI)).data.length)).toBe(0);
  await ctx.close();
});

test('synthèse des opérations (chiffres seulement), dossiers Dépenses et Salariés : semaine, relevé du mois', async ({ page }) => {
  test.setTimeout(180_000);
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  // Devis 2 000 € HT puis situation de 1 500 € HT sur le même chantier
  await choisirCli(page, 'Client Rentable', null, 'Villa Rentable');
  await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '2000');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await (await trouver(page, 'D-2026-001')).locator('[data-o]').click();
  await accepter(page);
  await page.click('[data-sv="situation"]');
  await page.fill('#si_c1', '75'); await page.click('[data-sv="situation_ok"]');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 (à émettre)', { timeout: 15_000 });
  await page.click('#dv_em'); await expect(page.locator('#dv_em')).toContainText('Confirmer'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Situation n° 1 F-2026-001', { timeout: 15_000 });
  // Onglet « Synthèse des opérations » : des chiffres, rien à remplir. Deux vues : « Par chantier » (au départ) et « Globale »
  await page.click('#es_tabs [data-es="cha"]');
  const rt = page.locator('#rt');
  await expect(rt.locator('h2')).toHaveText('Synthèse des opérations');
  await expect(rt.locator('[data-rt-vue="ch"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#sy')).toHaveCount(0);
  await expect(rt.locator('[data-rt]')).toContainText('⚠️ Aucune dépense saisie');
  // L'avertissement passe à la ligne au lieu de déborder
  expect(await page.evaluate(() => { const w = document.querySelector('#rt .rt-wn').getBoundingClientRect(), it = document.querySelector('#rt [data-rt]').getBoundingClientRect(); return w.right <= it.right + 1 && document.documentElement.scrollWidth <= innerWidth; })).toBe(true);
  // « Chantiers en cours » : un bouton ouvre et ferme la liste (choix gardé)
  const sec = rt.locator('[data-rt-sec="enc"]');
  await expect(sec).toHaveAttribute('aria-expanded', 'true');
  await expect(sec.locator('.rt-nb')).toHaveText('1');
  await sec.click();
  await expect(rt.locator('[data-rt]')).toBeHidden();
  await expect(sec).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bd_rto')).enc)).toBe(false);
  // Vue globale : période, tuiles, graphique ; l'export comptable est sous la synthèse
  await rt.locator('[data-rt-vue="glob"]').click();
  await expect(rt.locator('[data-rt-vue="glob"]')).toHaveAttribute('aria-selected', 'true');
  const sy = page.locator('#sy');
  await expect(sy).toContainText(/Chantiers en cours\s*1/);
  await expect(sy).toContainText(/Facturé HT\s*1\s500,00\s€\s*1 facture émise/);
  await expect(sy).toContainText(/Encaissé TTC\s*0,00/);
  await expect(sy).toContainText('Trésorerie'); await expect(sy).toContainText('TVA à mettre de côté');
  await expect(sy).toContainText(/Heures des salariés\s*0 h/);
  await expect(rt.locator('.sy-m')).toHaveCount(6);
  await expect(sy.locator('.sy-t', { hasText: 'Encaissé TTC' })).toHaveClass(/sy-ok/);
  await expect(sy.locator('.sy-t', { hasText: 'Dépenses HT' })).toHaveClass(/sy-dp/);
  await expect(sy).toContainText('Reste à encaisser');
  await expect(sy).toContainText(/Dépenses HT\s*0,00/);
  await expect(page.locator('#cx')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bd_rtv'))).toBe('glob');
  // « Chantiers en cours › Voir » ramène à la vue par chantier, liste ouverte
  await rt.locator('[data-sy-go="liste"]').click();
  await expect(rt.locator('[data-rt-vue="ch"]')).toHaveAttribute('aria-selected', 'true');
  await expect(rt.locator('[data-rt]')).toBeVisible();
  await expect(sec).toHaveAttribute('aria-expanded', 'true');
  await expect(rt.locator('input')).toHaveCount(0);
  await expect(rt.locator('[data-rt]')).toContainText(/Devis\s2\s000,00.*facturé\s1\s500,00.*Encaissé\s0,00/s);
  await expect(rt.locator('[data-rt] .rt-pl').first()).toHaveText('Facturé 75\u00a0%');
  await rt.locator('[data-rt]').click();
  await expect(rt.locator('h2')).toHaveText('Villa Rentable');
  await expect(rt).toContainText(/Devis HT\s*2\s000,00/);
  await expect(rt).toContainText(/Facturé HT\s*1\s500,00/);
  // Synthèse du chantier : ses tuiles et son graphique
  await expect(page.locator('#sy_c')).toContainText(/Facturé HT\s*1\s500,00\s€\s*75\u00a0% du devis/);
  await expect(page.locator('#sy_c')).toContainText(/Encaissé TTC\s*0,00/);
  await expect(page.locator('#sy_c')).toContainText('Reste à encaisser TTC');
  await expect(rt.locator('.sy-m')).toHaveCount(6);
  await expect(rt.locator('input')).toHaveCount(0);
  // « Ajouter une dépense » mène au dossier Dépenses de « Mes documents », chantier déjà choisi
  await page.click('[data-rt-dep]');
  await expect(page.locator('#dl_f [data-dlf="depenses"]')).toHaveClass(/on/);
  await expect(page.locator('#dp_ch option:checked')).toHaveText('Villa Rentable');
  await expect(page.locator('#rt_h')).toHaveCount(0);
  await page.fill('#rt_lib', 'Ciment et fers'); await page.fill('#rt_m', '300'); await page.click('[data-dp="add"]');
  await expect(page.locator('#rt_msg')).toContainText('Dépense ajoutée', { timeout: 15_000 });
  await expect(page.locator('#dl .rt-d .item')).toHaveCount(1);
  await expect(page.locator('#dl_f [data-dlf="depenses"]')).toContainText('1 dépense');
  // Dossier Salariés : fiche avec poste, taux brut et coût chargé
  await dossier(page, 'salaries');
  await expect(page.locator('#dl')).toContainText('Aucun salarié');
  await page.click('[data-sl="new"]');
  await page.fill('#sl_nom', 'Jean Test'); await page.fill('#sl_poste', 'Maçon'); await page.fill('#sl_brut', '13.5'); await page.fill('#sl_cout', '30');
  await page.click('[data-sl="ok"]');
  await expect(page.locator('#sl_msg')).toHaveText('Salarié enregistré : Jean Test.', { timeout: 15_000 });
  await expect(page.locator('#dl .cl-i')).toContainText(/Jean Test · Maçon\s*Brut 13,50\s€ \/ h · coût chargé 30,00\s€ \/ h · ce mois-ci : 0 h/);
  // Heures de la semaine : grille du lundi au dimanche, chantier + heures ; deux lignes le même jour
  const k = await page.evaluate(() => (new Date().getDay() + 6) % 7);
  await page.click('[data-sl="sem"]');
  await expect(page.locator('#sg_t')).toContainText('Semaine du');
  await expect(page.locator('.sg-j')).toHaveCount(7);
  await page.selectOption(`#sg_${k}_0_c`, { label: 'Villa Rentable' }); await page.fill(`#sg_${k}_0_h`, '8');
  await page.click(`[data-sg-add="${k}"]`);
  await expect(page.locator(`#sg_${k}_0_h`)).toHaveValue('8');
  await page.selectOption(`#sg_${k}_1_c`, { label: 'Villa Rentable' }); await page.fill(`#sg_${k}_1_h`, '2');
  await expect(page.locator('#sg_tot')).toHaveText('10 h');
  await page.click('[data-sl="sg_ok"]');
  await expect(page.locator('#sl_msg')).toHaveText('Semaine enregistrée : 10 h.', { timeout: 15_000 });
  // La grille est relue depuis la base : les heures sont là ; on corrige (les anciennes lignes sont remplacées)
  await expect(page.locator(`#sg_${k}_0_h`)).toHaveValue('8');
  await expect(page.locator(`#sg_${k}_1_h`)).toHaveValue('2');
  await page.fill(`#sg_${k}_1_h`, '1');
  await page.click('[data-sl="sg_ok"]');
  await expect(page.locator('#sl_msg')).toHaveText('Semaine enregistrée : 9 h.', { timeout: 15_000 });
  const hs = await page.evaluate(async () => (await SB.from('depenses').select('heures,montant_ht').not('salarie_id', 'is', null)).data);
  expect(hs.map(x => +x.heures).sort()).toEqual([1, 8]);
  expect(hs.reduce((a, x) => a + +x.montant_ht, 0)).toBe(270);
  await page.click('[data-sl="annul"]');
  await expect(page.locator('#dl .cl-i')).toContainText('ce mois-ci : 9 h');
  // Relevé du mois : semaines, total, montant brut, imprimable
  await page.click('[data-sl="rel"]');
  const rel = page.locator('#sl_rel');
  await expect(rel).toContainText('Entreprise Test Claude');
  await expect(rel).toContainText(/Jean Test\s*Maçon/);
  await expect(rel.locator('.rel-t tbody tr:not(.rel-s)')).toHaveCount(2);
  await expect(rel.locator('.rel-s')).toContainText(/Semaine du .*9 h/);
  await expect(rel).toContainText(/Total des heures\s*9 h/);
  await expect(rel).toContainText(/Montant brut \(heures × taux\)\s*121,50/);
  await expect(rel).toContainText('Par chantier : Villa Rentable 9 h');
  await page.evaluate(() => { window.IMPR = 0; window.print = () => { window.IMPR++; }; });
  await page.click('[data-sl="print"]');
  expect(await page.evaluate(() => window.IMPR)).toBe(1);
  await expect(page.locator('#impr')).toContainText('Jean Test');
  // La synthèse compte les dépenses et les heures
  await page.click('[data-sl="annul"]');
  await page.click('#es_tabs [data-es="cha"]');
  await page.click('[data-rt-x]');
  await expect(rt.locator('[data-rt-vue="ch"]')).toHaveAttribute('aria-selected', 'true');
  await rt.locator('[data-rt-vue="glob"]').click();
  await expect(sy).toContainText(/Dépenses HT\s*570,00/);
  await expect(sy).toContainText(/Résultat HT\s*930,00/);
  await expect(sy).toContainText(/Heures des salariés\s*9 h\s*coût 270,00/);
  await rt.locator('[data-rt-vue="ch"]').click();
  await expect(rt.locator('[data-rt]')).not.toContainText('Aucune dépense saisie');
  await rt.locator('[data-rt]').click();
  await expect(rt).toContainText('Heures sur ce chantier : Jean Test 9 h');
  await expect(rt.locator('.rt-mg')).toContainText(/Marge \(facturé − dépenses\)\s*930,00\s€\s*\(62 %\)/);
  await expect(rt.locator('.sv-f')).toContainText(/Main-d’œuvre · 270,00/);
  // Dépenses du chantier : repliées, rangées par mois, cumul par salarié et par type
  const dm = rt.locator('details.rt-dm');
  await expect(dm).not.toHaveAttribute('open', '');
  await dm.locator('summary').first().click();
  await expect(dm.locator('.rt-moh')).toHaveCount(1);
  await expect(dm.locator('.rt-moh')).toContainText(/570,00/);
  // Le mois se plie et se déplie (le plus récent est ouvert)
  await expect(dm.locator('details.rt-mo').first()).toHaveAttribute('open', '');
  await dm.locator('.rt-moh').click();
  await expect(dm.locator('.rt-dg').first()).toBeHidden();
  await dm.locator('.rt-moh').click();
  await expect(dm.locator('.rt-dg').first()).toBeVisible();
  await expect(dm.locator('.rt-dg > summary', { hasText: 'Heures de Jean Test' })).toContainText(/9 h · 1 jour\s*270,00/);
  await expect(dm.locator('.rt-dg > summary', { hasText: 'Matériaux' })).toContainText(/1 dépense\s*300,00/);
  await dm.locator('.rt-dg > summary', { hasText: 'Heures de Jean Test' }).click();
  await expect(dm.locator('.rt-dg[open] .item')).toHaveCount(2);
  await expect(page.locator('#sy_c')).toContainText(/Dépenses HT\s*570,00\s€\s*28\u00a0% du devis/);
  await expect(page.locator('#sy_c')).toContainText(/Heures des salariés\s*9 h\s*coût 270,00/);
  // Salarié retiré : plus dans la liste, ses heures restent sur le chantier
  await dossier(page, 'salaries');
  await page.click('[data-sl="off"]');
  await expect(page.locator('#dl')).toContainText('Aucun salarié', { timeout: 15_000 });
  await page.click('#es_tabs [data-es="cha"]');
  await expect(rt).toContainText('Heures sur ce chantier : Jean Test 9 h');
});

test('dépense depuis la photo d’une facture de fournisseur (dossier Dépenses) : lecture, photo gardée, suppression', async ({ page }) => {
  test.setTimeout(240_000);
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await choisirCli(page, 'Client Photo', null, 'Villa Photo');
  await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '2000');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await dossier(page, 'depenses');
  const dl = page.locator('#dl');
  await expect(dl.locator('[data-ph="1"]')).toBeVisible();
  // Image d'une facture de fournisseur
  const p2 = await page.context().newPage();
  await p2.setContent('<body style="font:22px Arial;padding:30px;background:#fff;color:#000;width:700px"><b style="font-size:30px">MATERIAUX DES ILES</b><br>ZI de la Jambette, 97232 Le Lamentin<br><br>Facture N° FA-2026-0412<br>Date : 05/12/2026<br><br><table style="font:22px Arial;width:100%"><tr><td>Ciment 35 kg</td><td>10</td><td>89,00</td></tr><tr><td>Parpaings</td><td>200</td><td>250,00</td></tr></table><br>Total HT 339,00<br>TVA 8,5 % 28,82<br>Total TTC 367,82</body>');
  const img = await p2.screenshot({ type: 'png' }); const pdf = await p2.pdf({ width: '800px', height: '1000px', printBackground: true }); await p2.close();
  // Scanner / Importer sont sur la même rangée que « Montant HT », et cachés pour la main-d’œuvre
  const hautM = await page.locator('#rt_m').boundingBox(), hautB = await dl.locator('[data-ph="1"]').boundingBox(), hautF = await dl.locator('[data-ph="f"]').boundingBox();
  expect(Math.abs(hautM.y - hautB.y)).toBeLessThan(3); expect(Math.abs(hautM.y - hautF.y)).toBeLessThan(3);
  await page.selectOption('#rt_cat', 'main_oeuvre');
  await expect(dl.locator('[data-ph="1"]')).toBeHidden(); await expect(dl.locator('[data-ph="f"]')).toBeHidden();
  await page.selectOption('#rt_cat', 'materiaux');
  await expect(dl.locator('[data-ph="1"]')).toBeVisible();
  // Deux façons : « Scanner » (appareil photo) ou « Importer » (photo de la galerie ou facture en PDF)
  await expect(dl.locator('[data-ph="1"]')).toHaveText(/Scanner/);
  await expect(dl.locator('[data-ph="f"]')).toHaveText(/Importer/);
  expect(await page.getAttribute('#rt_ph', 'capture')).toBe('environment');
  expect(await page.getAttribute('#rt_phf', 'capture')).toBeNull();
  expect(await page.getAttribute('#rt_phf', 'accept')).toContain('application/pdf');
  // Facture en PDF : la 1re page est lue comme une photo
  await page.setInputFiles('#rt_phf', { name: 'facture.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.locator('#rt_phv')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#rt_phm')).toContainText('Lu sur la photo', { timeout: 180_000 });
  await expect(page.locator('#rt_m')).toHaveValue('339');
  await page.click('[data-ph-x]');
  await page.fill('#rt_m', ''); await page.fill('#rt_lib', '');
  await expect(page.locator('#rt_phv')).toBeHidden();
  await page.setInputFiles('#rt_ph', { name: 'facture.png', mimeType: 'image/png', buffer: img });
  await expect(page.locator('#rt_phv')).toBeVisible();
  await expect(page.locator('#rt_phm')).toContainText('Lu sur la photo', { timeout: 180_000 });
  await expect(page.locator('#rt_m')).toHaveValue('339');
  await expect(page.locator('#rt_date')).toHaveValue('2026-12-05');
  await expect(page.locator('#rt_lib')).toHaveValue(/MATERIAUX DES ILES — facture FA-2026-0412/);
  await page.click('[data-dp="add"]');
  await expect(dl.locator('.rt-d .item')).toHaveCount(1, { timeout: 20_000 });
  await expect(dl.locator('.rt-d')).toContainText(/339,00/);
  // La photo est gardée : lien temporaire vers le fichier privé
  await page.evaluate(() => { window.LIENS = []; window.ouvrirLien = (u) => window.LIENS.push(u); });
  await dl.locator('[data-ph-voir]').click();
  await expect.poll(() => page.evaluate(() => window.LIENS.length)).toBe(1);
  expect(await page.evaluate(() => window.LIENS[0])).toMatch(/\/storage\/v1\/object\/sign\/justificatifs\//);
  const chemin = await page.evaluate(() => OPS.deps[0].justificatif);
  expect(chemin).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/);
  // Visible aussi (en lecture) dans la synthèse
  await page.click('#es_tabs [data-es="cha"]');
  await page.locator('#rt [data-rt]').click();
  await expect(page.locator('#rt [data-ph-voir]')).toHaveCount(1);
  await expect(page.locator('#rt [data-dp-del], #rt [data-rt-del]')).toHaveCount(0);
  // La suppression de la dépense efface aussi la photo
  await dossier(page, 'depenses');
  await dl.locator('[data-dp-del]').click();
  await expect(dl.locator('.rt-d .item')).toHaveCount(0);
  const reste = await page.evaluate(async () => (await SB.storage.from('justificatifs').list(E.id)).data.length);
  expect(reste).toBe(0);
});

test('suivi des paiements : paiement partiel, relance, facture payée, carte « À encaisser »', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await facturerDevis(page, async () => {
    await choisirCli(page, 'Client Paiement'); await page.fill('#aco', '0');
    await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '1000');
  });
  await page.click('#em'); await expect(page.locator('#em')).toContainText('Confirmer'); await page.click('#em');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001', { timeout: 15_000 });
  await expect(page.locator('#paie')).toContainText('Reste à encaisser (1 facture)');
  await expect(page.locator('#paie')).toContainText(/1\s085,00/);
  await expect(page.locator('#dl .item', { hasText: 'F-2026-001' })).toContainText('à payer');
  await page.click('#dv_x'); await expect(page.locator('#dv')).toBeHidden();
  // « À encaisser » est un dossier de « Mes documents » (2e, après Chantiers) : nombre de factures et total sous le titre
  await expect(page.locator('#paie')).toBeHidden();
  await expect(page.locator('#dl_f [data-dlf]').nth(1)).toHaveAttribute('data-dlf', 'encaisser');
  await expect(page.locator('#dl_f [data-dlf="encaisser"]')).toContainText(/À encaisser\s*1 facture · 1\s085,00/);
  await dossier(page, 'encaisser');
  await expect(page.locator('#paie')).toBeVisible();
  await expect(page.locator('#dl_f [data-dlf="chantiers"]')).toBeHidden();
  await page.click('#paie [data-pv]');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001');
  await expect(page.locator('#dl_f [data-dlf="encaisser"]')).toHaveClass(/on/);
  await expect(page.locator('#paie [data-pv]')).toHaveText('Fermer');
  await page.click('#paie [data-pv]'); await expect(page.locator('#dv')).toBeHidden();
  await expect(page.locator('#paie [data-pv]')).toHaveText('Voir');
  await page.click('#paie [data-pv]');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001');
  await expect(page.locator('#dv_pay')).toContainText('À payer avant le');
  await expect(page.locator('#py_m')).toHaveValue('1085.00');
  // Montant trop élevé : refusé par la base
  await page.fill('#py_m', '2000'); await page.click('[data-py="ok"]');
  await expect(page.locator('#py_msg')).toContainText('dépasse le reste à payer');
  // Paiement partiel par chèque
  await page.fill('#py_m', '500'); await page.selectOption('#py_mo', 'cheque'); await page.click('[data-py="ok"]');
  await expect(page.locator('#py_msg')).toHaveText('Paiement enregistré.');
  await expect(page.locator('#dv_pay')).toContainText(/Déjà payé\s*500,00/);
  await expect(page.locator('#dv_pay')).toContainText(/Reste à payer\s*585,00/);
  await expect(page.locator('#dv_pay')).toContainText('Chèque');
  // Relance par e-mail : message prêt, relance enregistrée, niveau suivant proposé
  await page.evaluate(() => { window.LIENS = []; window.ouvrirLien = (u) => window.LIENS.push(u); });
  await expect(page.locator('#py_n')).toHaveValue('1');
  // Relance par e-mail ENVOYÉE PAR KAZDOM (fonction simulée) : fenêtre préremplie, facture PDF jointe
  const window_envois = [];
  await page.route('**/functions/v1/envoyer-email', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'ok' });
    window_envois.push(r.request().postDataJSON());
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, copie: false }) });
  });
  await page.click('[data-py="mail"]');
  await expect(page.locator('.ce #ce_s')).toHaveValue(/^Rappel — facture F-2026-001/);
  await expect(page.locator('.ce #ce_m')).toHaveValue(/reste à régler : 585,00/);
  await expect(page.locator('.ce #ce_pdf')).toBeChecked();
  await page.click('.ce #ce_go');
  await expect(page.locator('.ce #ce_msg')).toContainText('adresse e-mail valide');
  await page.fill('.ce #ce_a', 'payeur@exemple.fr');
  await page.click('.ce #ce_go');
  await expect(page.locator('#py_msg')).toContainText('Rappel amical envoyé à payeur@exemple.fr', { timeout: 60_000 });
  await expect(page.locator('#py_msg')).toContainText('Relance enregistrée');
  await expect(page.locator('.ce')).toHaveCount(0);
  expect(window_envois[0].objet).toBe('relance');
  expect(window_envois[0].filename).toBe('Facture-F-2026-001.pdf');
  expect(Buffer.from(window_envois[0].pdf.slice(0, 8), 'base64').toString().startsWith('%PDF')).toBe(true);
  await expect(page.locator('#dv_pay')).toContainText('Relances déjà faites : 1');
  await expect(page.locator('#py_n')).toHaveValue('2');
  // Le reste : facture payée
  await page.click('[data-py="ok"]');
  await expect(page.locator('#dv_pay')).toContainText('✅ Payée');
  await expect(page.locator('#py_m')).toHaveCount(0);
  await expect(page.locator('#paie')).toContainText('Toutes vos factures émises sont payées', { timeout: 20_000 });
  await expect(page.locator('#dl_f [data-dlf="encaisser"]')).toContainText('tout est payé');
  await dossier(page, 'chantiers');
  await expect(page.locator('#dl .item', { hasText: 'F-2026-001' })).toContainText('payée');
  expect(await page.evaluate(async () => (await SB.from('documents').select('statut').eq('id', DVI).single()).data.statut)).toBe('paye');
  // Supprimer un paiement : la facture redevient à payer
  await page.locator('#dv_pay [data-pd]').last().click();
  await expect(page.locator('#dv_pay')).toContainText(/Reste à payer\s*585,00/);
  expect(await page.evaluate(async () => (await SB.from('documents').select('statut').eq('id', DVI).single()).data.statut)).toBe('envoye');
  // Export pour le comptable : résumé du mois et fichiers CSV
  await page.click('#es_tabs [data-es="cha"]');
  await expect(page.locator('#cx')).toBeVisible();
  await expect(page.locator('#dl')).toBeHidden();
  await page.click('[data-cx="ouvrir"]');
  await expect(page.locator('#cx_r')).toContainText(/Factures émises\s*1/);
  await expect(page.locator('#cx_r')).toContainText(/Chiffre d’affaires HT\s*1\s000,00/);
  await expect(page.locator('#cx_r')).toContainText(/TVA 8,5 % sur 1\s000,00\s€ HT\s*85,00/);
  await expect(page.locator('#cx_r')).toContainText(/Encaissé sur la période\s*500,00/);
  const fs = require('fs');
  const [v] = await Promise.all([page.waitForEvent('download'), page.click('[data-cx="ventes"]')]);
  expect(v.suggestedFilename()).toMatch(/^kazdom-ventes-\d{4}-\d{2}-01_\d{4}-\d{2}-\d{2}\.csv$/);
  const tv = fs.readFileSync(await v.path(), 'utf8');
  expect(tv.charCodeAt(0)).toBe(0xfeff);
  const lv = tv.slice(1).trim().split('\r\n');
  expect(lv).toHaveLength(2);
  expect(lv[0]).toMatch(/^Date;N° pièce;Type;Client;/);
  expect(lv[1]).toMatch(/;F-2026-001;Facture;Client Paiement;/);
  expect(lv[1]).toContain(';1000,00;8,50;85,00;1085,00;non;0,00;0,00;0,00;1085,00;500,00;585,00;');
  const [en] = await Promise.all([page.waitForEvent('download'), page.click('[data-cx="enc"]')]);
  const le = fs.readFileSync(await en.path(), 'utf8').slice(1).trim().split('\r\n');
  expect(le).toEqual(['Date;Facture;Client;Moyen de paiement;Montant;Objet', expect.stringMatching(/^\d{2}\/\d{2}\/\d{4};F-2026-001;Client Paiement;Chèque;500,00;Facture$/)]);
  // L'année dernière : rien
  await page.selectOption('#cx_p', 'an_p');
  await expect(page.locator('#cx_r')).toContainText(/Factures émises\s*0/);
  // « Mon accueil » : bulles à jour, et elles mènent au bon endroit
  await page.click('header .logo');
  await expect(page.locator('#acc_moi')).toBeVisible();
  await expect(page.locator('#am_b [data-am="paie"]')).toContainText(/Reste à encaisser\s*585,00/, { timeout: 15_000 });
  await expect(page.locator('#am_b [data-am="fact"]')).toContainText(/1\s000,00\s€\sHT/);
  await expect(page.locator('#am_b [data-am="fact"]')).toContainText(/encaissé ce mois : 500,00/);
  await page.click('#am_b [data-am="paie"]');
  await expect(page).toHaveURL(/#espace$/);
  await expect(page.locator('#paie')).toBeVisible();
  await expect(page.locator('#paie')).toContainText('F-2026-001');
});

test('dossier Clients : ajout, modification, choix dans un devis, suppression seulement sans document', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await page.click('#es_tabs [data-es="doc"]');
  await expect(page.locator('#doc_c h2')).toHaveText('Tâches');
  // Une fois connecté : pas de saisie libre du nom, seulement la liste, avec « + Nouveau client »
  await expect(page.locator('#cli_sw')).toBeVisible();
  await expect(page.locator('#cli')).toBeHidden();
  await expect(page.locator('#cli_s option')).toHaveText(['Choisir…', '+ Nouveau client (fiche complète)']);
  await page.selectOption('#cli_s', 'new');
  await expect(page.locator('#es_tabs [data-es="docs"]')).toHaveClass(/on/);
  await expect(page.locator('#dl .cl-ret')).toContainText('vous revenez à votre document');
  await page.click('[data-cl="annul"]');
  await expect(page.locator('#es_tabs [data-es="doc"]')).toHaveClass(/on/);
  await expect(page.locator('#cli_s')).toHaveValue('');
  await page.click('#es_tabs [data-es="docs"]');
  await dossier(page, 'clients');
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toContainText('0 client');
  await expect(page.locator('#dl')).toContainText('Aucun client pour l’instant');
  await page.click('[data-cl="new"]');
  await page.click('[data-cl="ok"]');
  await expect(page.locator('#cl_e')).toHaveText('Indiquez le nom du client.');
  // particulier par défaut : pas de SIREN
  await expect(page.locator('.cl-k input:checked')).toHaveValue('particulier');
  await expect(page.locator('#cl_s')).toBeHidden();
  await page.fill('#cl_n', 'Mme Joseph'); await page.fill('#cl_a', '5 rue des Flamboyants, 97200 Fort-de-France');
  await page.fill('#cl_t', '0696 00 00 00');
  await page.click('[data-cl="ok"]');
  await expect(page.locator('#dl .item.cl')).toHaveCount(1);
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toContainText('1 client');
  await page.click('[data-cl="new"]'); await page.fill('#cl_n', 'mme joseph'); await page.click('[data-cl="ok"]');
  await expect(page.locator('#cl_e')).toHaveText('Un client porte déjà ce nom.');
  // entreprise : son nom propose les entreprises de l'annuaire public (réponse simulée), qui remplissent la fiche
  await page.route(/recherche-entreprises/, r => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { results: [{ nom_complet: 'SARL Bâti Sud', nature_juridique: '5499',
    siege: { siret: '98765432100015', adresse: 'ZI LES MANGLES 97232 LE LAMENTIN', code_postal: '97232', libelle_commune: 'LE LAMENTIN' } }] } }));
  await page.click('.cl-k label:has-text("Entreprise")');
  await expect(page.locator('#cl_nl')).toHaveText('Nom de l’entreprise *');
  await expect(page.locator('#cl_s')).toBeVisible();
  await page.fill('#cl_s', '123'); await page.click('[data-cl="ok"]');
  await expect(page.locator('#cl_e')).toContainText('9 chiffres');
  await page.fill('#cl_n', 'bati sud');
  await expect(page.locator('#cl_sug [data-cls]')).toHaveCount(1);
  await expect(page.locator('#cl_sug')).toContainText('SIRET 98765432100015 · 97232 LE LAMENTIN');
  await page.click('#cl_sug [data-cls]');
  await expect(page.locator('#cl_n')).toHaveValue('SARL Bâti Sud');
  await expect(page.locator('#cl_a')).toHaveValue('ZI LES MANGLES 97232 LE LAMENTIN');
  await expect(page.locator('#cl_s')).toHaveValue('98765432100015');
  await expect(page.locator('#cl_ok')).toContainText('Ajoutez son téléphone et son e-mail');
  await expect(page.locator('#cl_t')).toBeFocused();
  await page.fill('#cl_m', 'contact@batisud.example'); await page.click('[data-cl="ok"]');
  await expect(page.locator('#dl .item.cl')).toHaveCount(2);
  // modifier
  await page.locator('#dl .item.cl', { hasText: 'SARL Bâti Sud' }).locator('[data-cl="mod"]').click();
  await page.fill('#cl_a', 'ZI Les Mangles, 97232 Le Lamentin'); await page.click('[data-cl="ok"]');
  await expect(page.locator('#dl .item.cl', { hasText: 'SARL Bâti Sud' })).toContainText('ZI Les Mangles');
  await expect(page.locator('#dl .item.cl', { hasText: 'SARL Bâti Sud' })).toContainText('🏢');
  await expect(page.locator('#dl .item.cl', { hasText: 'Mme Joseph' })).toContainText('👤');
  // faire un devis pour ce client : choisi dans la liste, adresse et SIREN repris, champs cachés
  await page.locator('#dl .item.cl', { hasText: 'Mme Joseph' }).locator('[data-cl="devis"]').click();
  await expect(page.locator('#es_tabs [data-es="doc"]')).toHaveClass(/on/);
  await expect(page.locator('#cli_s option:checked')).toHaveText('Mme Joseph');
  await expect(page.locator('#cli')).toBeHidden();
  await expect(page.locator('#cadr')).toBeHidden();
  await expect(page.locator('#cli_r')).toContainText('5 rue des Flamboyants');
  await expect(page.locator('#sheet')).toContainText('Mme Joseph');
  await expect(page.locator('#sheet')).toContainText('5 rue des Flamboyants');
  // changer de client dans la liste, puis revenir à « nouveau client »
  await page.selectOption('#cli_s', { label: 'SARL Bâti Sud' });
  await expect(page.locator('#cli_r')).toContainText('ZI Les Mangles');
  await expect(page.locator('#cli_r')).toContainText('SIREN 987654321');
  expect(await page.evaluate(() => CLIENTS.map(c => [c.nom, c.categorie, c.siren]))).toEqual([['Mme Joseph', 'particulier', null], ['SARL Bâti Sud', 'entreprise', '987654321']]);
  await page.selectOption('#cli_s', '');
  await expect(page.locator('#cli')).toBeHidden();
  await expect(page.locator('#cli')).toHaveValue('');
  // « + Nouveau client » depuis le document : fiche complète dans 📁 Clients, puis retour avec ce client choisi
  await page.selectOption('#cli_s', 'new');
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toHaveClass(/on|sel|act/);
  await page.fill('#cl_n', 'M. Nouveau'); await page.fill('#cl_a', '1 allée Neuve, 97300 Cayenne');
  await page.click('[data-cl="ok"]');
  await expect(page.locator('#es_tabs [data-es="doc"]')).toHaveClass(/on/);
  await expect(page.locator('#cli_s option:checked')).toHaveText('M. Nouveau');
  await expect(page.locator('#cli_m')).toContainText('Fiche de « M. Nouveau » enregistrée');
  await expect(page.locator('#cli_r')).toContainText('1 allée Neuve');
  // un nom sans fiche (ancien document, devis préparé depuis un marché) : « créer sa fiche », nom repris
  await page.evaluate(() => { $('cli').value = 'Acheteur Sans Fiche'; syncCli(); });
  await expect(page.locator('#cli_s option:checked')).toHaveText('Acheteur Sans Fiche (sans fiche)');
  await page.click('#cli_r [data-cl="creer"]');
  await expect(page.locator('#cl_n')).toHaveValue('Acheteur Sans Fiche');
  await page.click('[data-cl="annul"]');
  await expect(page.locator('#es_tabs [data-es="doc"]')).toHaveClass(/on/);
  await page.selectOption('#cli_s', { label: 'Mme Joseph' });
  await chantier(page, 'Villa Joseph');
  await unLot(page); await page.locator('#cat .item').first().click();
  await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await page.click('#es_tabs [data-es="docs"]');
  await dossier(page, 'clients');
  const jo = page.locator('#dl .item.cl', { hasText: 'Mme Joseph' });
  await expect(jo).toContainText('1 document');
  await expect(jo.locator('[data-cl="del"]')).toHaveCount(0);
  // un document ouvert : le client est retrouvé dans la liste
  await dossier(page, 'chantiers');
  await page.locator('#dl .item', { hasText: 'D-2026-001' }).locator('[data-o]').click();
  await expect(page.locator('#dv_t')).toContainText('D-2026-001');
  await page.click('#dv_mod');
  await expect(page.locator('#cli_s option:checked')).toHaveText('Mme Joseph');
  await page.click('#ed_x');
  // supprimer un client sans document (avec confirmation)
  await dossier(page, 'clients');
  const bs = page.locator('#dl .item.cl', { hasText: 'SARL Bâti Sud' }).locator('[data-cl="del"]');
  await bs.click();
  await expect(bs).toHaveText('Confirmer la suppression');
  await bs.click();
  await expect(page.locator('#dl .item.cl')).toHaveCount(2);
});

test('logo de l’entreprise : enregistré en ligne, gardé après rechargement, sur le document affiché', async ({ page }) => {
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await page.click('#es_tabs [data-es="ent"]');
  await page.setInputFiles('#e_logo_f', path.join(__dirname, 'fichiers', 'logo-test.png'));
  await expect(page.locator('#e_logo_m')).toContainText('Logo enregistré');
  expect(await page.evaluate(async () => ((await SB.from('entreprises').select('logo').eq('id', E.id).single()).data.logo || '').slice(0, 22))).toBe('data:image/png;base64,');
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!E && AB && LOGO.length > 100), { timeout: 20_000 }).toBe(true);
  await page.click('#es_tabs [data-es="doc"]');
  await choisirCli(page, 'Client Logo'); await unLot(page); await page.click('#free'); await page.click('#sv');
  await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await dossier(page, 'chantiers');
  await page.locator('#dl .item', { hasText: 'D-2026-001' }).locator('[data-o]').click();
  await expect(page.locator('#dv_s img.logo')).toHaveCount(1);
});

test('formule Équipe : invitation par lien, employé, droits, retrait, 5 places', async ({ page, browser }) => {
  await inscrire(page, 'ent', 'Patron Test Claude');
  await page.evaluate(() => { window.LIENS = []; window.ouvrirLien = (u) => window.LIENS.push(u); });
  await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#eq')).toContainText('1 place utilisée sur 5');
  await page.click('#eq [data-inv]');
  await expect(page.locator('#eq .eq-m')).toContainText('Lien créé');
  const lien = await page.locator('#eq .eq-url').inputValue();
  expect(lien).toMatch(/\?invitation=[\w-]+$/);
  await page.click('#eq [data-sh="wa"]');
  expect(decodeURIComponent(await page.evaluate(() => window.LIENS[0]))).toContain('rejoindre l’équipe Patron Test Claude');
  // L'employé ouvre le lien et crée son compte
  const ctx = await browser.newContext({ ...require('@playwright/test').devices['iPhone 13'], baseURL: 'http://localhost:8765' });
  const emp = await ctx.newPage();
  emp.on('dialog', d => d.accept());
  await sansEmail(emp);
  await emp.goto(lien);
  await expect(emp.locator('#c_inv')).toContainText('rejoindre l’équipe de « Patron Test Claude »');
  await expect(emp.locator('#c_who')).toBeHidden();
  await emp.fill('#c_nom', 'Employé Test');
  await emp.fill('#c_mail', `test.batidoc.emp.${Date.now()}@example.com`);
  await emp.fill('#c_pw', MDP); await emp.check('#c_cgu'); await emp.click('#c_up');
  await expect(emp).toHaveURL(/#accueil$/, { timeout: 20_000 });
  nouveaux.push(emp);
  await expect.poll(() => emp.evaluate(() => E && E.nom), { timeout: 20_000 }).toBe('Patron Test Claude');
  expect(await emp.evaluate(() => ROLE)).toBe('membre');
  await emp.evaluate(() => { location.hash = '#espace'; });
  // Droits : tout sauf l'administration
  await emp.click('#es_tabs [data-es="ent"]');
  await expect(emp.locator('#e_nom')).toBeDisabled();
  await expect(emp.locator('#eq')).toContainText('Vous faites partie de l’équipe');
  const modif = await emp.evaluate(async () => (await SB.from('entreprises').update({ nom: 'Pirate' }).eq('id', E.id).select()).data?.length ?? -1);
  expect(modif).toBe(0);
  expect((await emp.evaluate(async () => (await SB.rpc('creer_invitation', { p_entreprise: E.id })).error?.message || ''))).toContain('reserve_au_proprietaire');
  await emp.click('#es_tabs [data-es="abo"]');
  await expect(emp.locator('#abo')).toContainText('géré par le patron');
  await expect(emp.locator('#abo [data-payer]')).toHaveCount(0);
  await emp.click('#es_tabs [data-es="doc"]');
  await choisirCli(emp, 'Client de l’employé');
  await unLot(emp); await emp.locator('#cat .item').first().click();
  await emp.click('#sv');
  await expect(emp.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  // Le patron voit le devis de l'employé et son équipe
  await page.reload();
  await expect.poll(() => page.evaluate(() => DOCS.length), { timeout: 20_000 }).toBe(1);
  await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#eq')).toContainText('Employé Test');
  await expect(page.locator('#eq')).toContainText('2 places utilisées sur 5');
  // Le lien ne sert qu'une fois
  expect(await page.evaluate(async (c) => (await SB.rpc('infos_invitation', { p_code: c })).data.valide, lien.split('=')[1])).toBe(false);
  // Retrait : l'employé n'a plus accès
  await page.click('#eq [data-rm]');
  await expect(page.locator('#eq .eq-m')).toHaveText('Personne retirée de l’équipe.');
  await emp.reload();
  // Retiré, c'est fini : aucune entreprise ni essai créés pour lui, seulement son compte
  await expect(emp.locator('#sans_ent')).toBeVisible({ timeout: 20_000 });
  expect(await emp.evaluate(() => [E, ROLE])).toEqual([null, 'retire']);
  await expect(emp.locator('#prev')).toBeHidden();
  await expect(emp.locator('#es_tabs')).toBeHidden();
  await expect(emp.locator('#cpt_e')).toBeVisible();
  expect(await emp.evaluate(async () => (await SB.from('membres').select('entreprise_id')).data.length)).toBe(0);
  // 5 places au maximum, invitations en attente comprises
  for (let i = 0; i < 4; i++) { await page.click('#eq [data-inv]'); await expect(page.locator('#eq .eq-m')).toContainText('Lien créé'); }
  await expect(page.locator('#eq')).toContainText('Équipe complète');
  await expect(page.locator('#eq [data-inv]')).toHaveCount(0);
  expect(await page.evaluate(async () => (await SB.rpc('creer_invitation', { p_entreprise: E.id })).error?.message || '')).toContain('equipe_complete');
  await page.locator('#eq [data-an]').first().click();
  await expect(page.locator('#eq [data-inv]')).toHaveCount(1);
});

test('dupliquer un devis ; rappels « À faire » : devis sans réponse, facture à émettre, pastille de l’onglet', async ({ page }) => {
  test.setTimeout(120_000);
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await page.click('#es_tabs [data-es="doc"]'); await page.click('#nw');
  await choisirCli(page, 'Client Original'); await unLot(page); await page.click('#free'); await page.fill('[data-p="1"]', '200');
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await dossier(page, 'devis');
  // Dossier ouvert : les autres dossiers sont cachés
  await expect(page.locator('#dl_f [data-dlf="clients"]')).toBeHidden();
  await expect(page.locator('#dl_f [data-dlr]')).toBeVisible();
  // « Voir » ouvre le document, le même bouton (« Fermer ») le referme
  const vo = page.locator('#dl .item', { hasText: 'D-2026-001' }).locator('[data-o]');
  await vo.click(); await expect(page.locator('#dv')).toBeVisible(); await expect(vo).toHaveText('Fermer');
  await vo.click(); await expect(page.locator('#dv')).toBeHidden(); await expect(vo).toHaveText('Voir');
  await vo.click(); await expect(page.locator('#dv')).toBeVisible();
  // Dupliquer : copie ajustée sur place, enregistrée comme un nouveau devis ; l'original ne change pas
  await page.click('#dv_dup');
  await expect(page.locator('#ed')).toBeVisible();
  await expect(page.locator('#ed_t')).toContainText('Copie du devis D-2026-001');
  await expect(page.locator('#num')).toHaveValue('');
  await expect(page.locator('#ht')).toHaveText(/200,00/);
  // Le client d'origine est repris (liste « Client ») : on en choisit un autre
  await expect(page.locator('#cli_s option:checked')).toHaveText('Client Original');
  // pendant une modification sur place, « + Nouveau client » ouvre la fiche dans la carte
  await page.selectOption('#cli_s', 'new');
  await expect(page.locator('#cli_nf')).toBeVisible();
  await page.fill('#cli_nf #cl_n', 'Client Copie'); await page.click('#cli_nf [data-cl="ok"]');
  await expect(page.locator('#cli_nf')).toBeHidden();
  await expect(page.locator('#cli_s option:checked')).toHaveText('Client Copie');
  await expect(page.locator('#ed')).toBeVisible();
  await page.click('#sv'); await expect(page.locator('#sv')).toHaveText('Enregistré ✓', { timeout: 30_000 });
  await expect(page.locator('#num')).toHaveValue('D-2026-002');
  await page.click('#ed_x');
  await expect(page.locator('#dv_t')).toHaveText('Devis D-2026-002', { timeout: 15_000 });
  await expect(page.locator('#dv_s')).toContainText('Client Copie');
  await expect(page.locator('#dl')).toContainText('Client Original');
  await expect(page.locator('#rap')).toBeHidden();
  // Devis envoyé il y a 20 jours sans réponse : rappel, pastille, message de relance
  await page.click('[data-et="env"]');
  await expect(page.locator('#dv_etat')).toContainText('Envoyé au client');
  const e = await page.evaluate(async () => { const d = new Date(); d.setDate(d.getDate() - 20);
    const r = await SB.from('documents').update({ envoye_le: d.toISOString() }).eq('id', DVI); await docs(); return r.error?.message || ''; });
  expect(e).toBe('');
  await expect(page.locator('#rap')).toContainText('Devis D-2026-002 : sans réponse depuis 20 jours');
  await expect(page.locator('#es_tabs [data-es="docs"] .bdg')).toHaveText('1');
  await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); navigator.clipboard.writeText = async t => { window._copie = t; }; });
  await page.click('#rap [data-rp="msg"]');
  await expect(page.locator('#rap_m')).toContainText('Message de relance copié');
  expect(await page.evaluate(() => window._copie)).toContain('devis n° D-2026-002');
  // Relance du devis par e-mail, envoyée par Kazdom (fonction simulée), sans pièce jointe
  const window_envois = [];
  await page.route('**/functions/v1/envoyer-email', async (r) => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'ok' });
    window_envois.push(r.request().postDataJSON());
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, copie: false }) });
  });
  await page.click('#rap [data-rp="mail"]');
  await expect(page.locator('.ce #ce_s')).toHaveValue(/^Relance — devis D-2026-002/);
  await expect(page.locator('.ce #ce_pdf')).toHaveCount(0);
  await page.fill('.ce #ce_a', 'client@exemple.fr');
  await page.click('.ce #ce_go');
  await expect(page.locator('#rap_m')).toContainText('Relance du devis D-2026-002 envoyée à client@exemple.fr', { timeout: 30_000 });
  expect(window_envois[0].pdf).toBeUndefined();
  expect(window_envois[0].message).toContain('devis n° D-2026-002');
  await page.unroute('**/functions/v1/envoyer-email');
  // Devis accepté : le rappel du devis disparaît, la facture préparée est « à émettre »
  await page.click('#rap [data-rp="voir"]');
  await expect(page.locator('#dv_t')).toHaveText('Devis D-2026-002');
  await accepter(page, true);
  await expect(page.locator('#rap')).toContainText('Facture (à émettre) : à vérifier et émettre');
  await expect(page.locator('#rap')).not.toContainText('sans réponse');
  await page.click('#rap [data-rp="voir"]');
  await page.click('#dv_em'); await page.click('#dv_em');
  await expect(page.locator('#dv_t')).toHaveText('Facture F-2026-001', { timeout: 15_000 });
  await expect(page.locator('#rap')).toBeHidden();
  await expect(page.locator('#es_tabs [data-es="docs"] .bdg')).toBeHidden();
  // Case Chantier : liste des chantiers déjà créés + « Nouveau chantier » (nom, adresse, code postal, commune, département)
  await page.click('#es_tabs [data-es="doc"]'); await page.click('#nw');
  await expect(page.locator('#cha')).toBeHidden();
  await expect(page.locator('#terr_w')).toBeHidden();
  await expect(page.locator('#cha_s option')).toContainText(['Choisir un chantier…', 'Chantier Client Original', '+ Nouveau chantier']);
  await page.selectOption('#cha_s', { label: 'Chantier Client Original' });
  await expect(page.locator('#cha')).toHaveValue('Chantier Client Original');
  await expect(page.locator('#cha_r')).toContainText('modifier la fiche');
  await page.selectOption('#cha_s', 'new');
  await page.click('#cha_nf [data-chf="ok"]');
  await expect(page.locator('#ch_m')).toHaveText('Indiquez le nom du chantier');
  await page.fill('#ch_n', 'chantier client original');
  await page.click('#cha_nf [data-chf="ok"]');
  await expect(page.locator('#ch_m')).toContainText('existe déjà');
  await page.fill('#ch_n', 'Villa Bellevue'); await page.fill('#ch_a', '12 rue des Flamboyants');
  await page.fill('#ch_cp', '97300'); await expect(page.locator('#ch_d')).toHaveValue('2');
  await page.fill('#ch_cp', '97233'); await expect(page.locator('#ch_d')).toHaveValue('0');
  await page.fill('#ch_v', 'Schœlcher');
  await page.click('#cha_nf [data-chf="ok"]');
  await expect(page.locator('#cha_nf')).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#cha')).toHaveValue('Villa Bellevue');
  await expect(page.locator('#cha_s option:checked')).toHaveText('Villa Bellevue — Schœlcher');
  await expect(page.locator('#cha_r')).toContainText('12 rue des Flamboyants, 97233 Schœlcher · Martinique');
  expect(await page.evaluate(() => [$('terr').selectedIndex, $('tva').value])).toEqual([0, '8.5']);
  await expect(page.locator('#sheet')).toContainText('Villa Bellevue12 rue des Flamboyants, 97233 Schœlcher');
  // modifier la fiche : passe en Guyane, TVA à 0
  await page.click('#cha_r [data-chm]');
  await expect(page.locator('#ch_n')).toHaveValue('Villa Bellevue');
  await page.fill('#ch_cp', '97300'); await page.fill('#ch_v', 'Cayenne');
  await page.click('#cha_nf [data-chf="ok"]');
  await expect(page.locator('#cha_r')).toContainText('97300 Cayenne · Guyane', { timeout: 15_000 });
  expect(await page.evaluate(() => [$('terr').selectedIndex, $('tva').value])).toEqual([2, '0']);
  const db = await page.evaluate(async () => (await SB.from('chantiers').select('adresse,code_postal,commune,territoire').eq('nom', 'Villa Bellevue').single()).data);
  expect(db).toEqual({ adresse: '12 rue des Flamboyants', code_postal: '97300', commune: 'Cayenne', territoire: 'guyane' });
});

test('mes prestations (étoile) et modèles de devis : garder, mettre à jour le prix, retirer ; enregistrer, reprendre, supprimer un modèle', async ({ page }) => {
  test.setTimeout(180_000);
  await inscrire(page, 'ent', 'Entreprise Test Claude');
  await page.click('#es_tabs [data-es="doc"]');
  await unLot(page, 'Salle de bain');
  await page.click('#free');
  const ligne = page.locator('#lines .line:not(.part)').first();
  await ligne.locator('[data-n]').fill('Pose faïence murale test');
  await page.locator('#lines [data-p]').first().fill('45');
  await page.locator('#lines [data-p]').first().dispatchEvent('change');
  // ☆ : gardée dans « Mes prestations », lot ⭐ en tête du catalogue
  await ligne.locator('[data-fav]').click();
  await expect(page.locator('#lines [data-fav]').first()).toHaveText('★', { timeout: 15_000 });
  await expect(page.locator('#lots [data-l="Mes prestations"]')).toBeVisible();
  await expect(page.locator('#lots [data-l]').first()).toHaveAttribute('data-l', 'Mes prestations');
  await page.click('#lots [data-l="Mes prestations"]');
  await expect(page.locator('#cat')).toContainText('Pose faïence murale test');
  await expect(page.locator('#cat')).toContainText(/45,00/);
  // Recherche : en tête des résultats
  await page.fill('#q', 'faïence murale test');
  await expect(page.locator('#cat .item').first()).toContainText('Pose faïence murale test');
  await page.fill('#q', ''); await page.locator('#q').dispatchEvent('input');
  // ★ avec un autre prix : prix mis à jour
  await page.locator('#lines [data-p]').first().fill('50');
  await page.locator('#lines [data-p]').first().dispatchEvent('change');
  await page.locator('#lines [data-fav]').first().click();
  await expect(page.locator('#cat')).toContainText(/50,00/, { timeout: 15_000 });
  // Modèle de devis
  await expect(page.locator('#mdl')).toBeVisible();
  await page.locator('#mdl summary').click();
  await expect(page.locator('#mdl_l')).toContainText('Aucun modèle');
  await page.click('#mdl_sv');
  await expect(page.locator('#mdl_m')).toHaveText('Donnez un nom au modèle.');
  await page.fill('#mdl_n', 'Salle de bain test');
  await page.click('#mdl_sv');
  await expect(page.locator('#mdl_m')).toContainText('enregistré ✓', { timeout: 15_000 });
  await expect(page.locator('#mdl_l')).toContainText(/Salle de bain test\s*1 lot · 1 ligne · 50,00/);
  // Même nom : refusé
  await page.fill('#mdl_n', 'salle de bain TEST'); await page.click('#mdl_sv');
  await expect(page.locator('#mdl_m')).toHaveText('Un modèle porte déjà ce nom.', { timeout: 15_000 });
  // Nouveau document vide : « Utiliser » reprend le lot et la ligne
  await page.click('#nw');
  await expect(page.locator('#lines .line:not(.part)')).toHaveCount(0);
  if (!(await page.locator('#mdl_l').isVisible())) await page.locator('#mdl summary').click();
  await page.click('#mdl [data-mdu]');
  await expect(page.locator('#lines .line:not(.part) [data-n]').first()).toHaveValue('Pose faïence murale test');
  await expect(page.locator('#lines .part input').first()).toHaveValue('Salle de bain');
  await expect(page.locator('#mdl_m')).toContainText('repris');
  // Supprimer le modèle
  await page.click('#mdl [data-mdx]');
  await expect(page.locator('#mdl_l')).toContainText('Aucun modèle', { timeout: 15_000 });
  // ★ même prix : retirée de mes prestations
  await page.locator('#lines [data-fav]').first().click();
  await expect(page.locator('#lines [data-fav]').first()).toHaveText('☆', { timeout: 15_000 });
  await expect(page.locator('#lots [data-l="Mes prestations"]')).toHaveCount(0);
});

test('« Mon entreprise » en sections : encart « À compléter » qui se met à jour', async ({ page }) => {
  await inscrire(page, 'ent', 'Sections Entreprise');
  await page.click('#es_tabs [data-es="ent"]');
  for (const t of ['Identité', '📞 Coordonnées', '🏦 Coordonnées bancaires', 'Assurance décennale', 'TVA', 'Déchets de chantier']) await expect(page.locator('.ent-s h3', { hasText: t })).toBeVisible();
  await expect(page.locator('#e_mq')).toContainText('e-mail');
  await expect(page.locator('#e_mq')).toContainText('téléphone');
  await page.fill('#e_mail', 'patron@exemple.fr');
  await expect(page.locator('#e_mq')).not.toContainText('e-mail');
  for (const [id, v] of [['#e_siret', '12345678900011'], ['#e_forme', 'SARL'], ['#e_rcs', 'RCS Fort-de-France'], ['#e_adr', '1 rue A'], ['#e_tel', '0696000000'], ['#e_ass', 'Assureur'], ['#e_zone', 'Martinique']]) await page.fill(id, v);
  await expect(page.locator('#e_mq')).toBeHidden();
  // Enregistré automatiquement : relu après rechargement
  await page.waitForTimeout(1500);
  await page.reload(); await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#e_mail')).toHaveValue('patron@exemple.fr', { timeout: 15_000 });
  await expect(page.locator('#e_mq')).toBeHidden();
  // E-mails automatiques : prévenir à la signature (coché au départ), relances automatiques (à cocher)
  await expect(page.locator('#e_notsig')).toBeChecked();
  await expect(page.locator('#e_rauto')).not.toBeChecked();
  await page.check('#e_rauto'); await page.uncheck('#e_notsig');
  await page.waitForTimeout(1500);
  await page.reload(); await page.click('#es_tabs [data-es="ent"]');
  await expect(page.locator('#e_rauto')).toBeChecked({ timeout: 15_000 });
  await expect(page.locator('#e_notsig')).not.toBeChecked();
});

test('alertes de marchés : création, e-mail du matin activable, suppression', async ({ page }) => {
  await inscrire(page, 'ent', 'Alertes Entreprise');
  await page.goto('/#marches');
  await expect(page.locator('#a_l')).toContainText('Aucune alerte', { timeout: 15_000 });
  await expect(page.locator('#a_mail')).toBeChecked();
  await page.selectOption('#a_t', 'martinique'); await page.fill('#a_k', 'toiture, étanchéité');
  await page.click('#a_ok');
  await expect(page.locator('#a_l .item')).toHaveCount(1);
  await expect(page.locator('#a_l .item')).toContainText('toiture');
  await page.uncheck('#a_mail');
  await expect.poll(() => page.evaluate(async () => (await SB.from('entreprises').select('alertes_email').eq('id', window.E.id).single()).data?.alertes_email)).toBe(false);
  await page.reload();
  await expect(page.locator('#a_l .item')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator('#a_mail')).not.toBeChecked();
  await page.click('#a_l [data-a]');
  await expect(page.locator('#a_l')).toContainText('Aucune alerte');
});

test('mot de passe oublié : le lien reçu ouvre le choix, le nouveau mot de passe marche, l’ancien non', async ({ page, browser }) => {
  const email = await inscrire(page, 'part', 'Test Motdepasse');
  // Le lien de l'e-mail ramène sur le site avec une session dans l'adresse : on reproduit cette adresse avec une vraie session
  const frais = await (await browser.newContext()).newPage();
  const s = await page.evaluate(async ([e, m]) => { const c = supabase.createClient(SB.supabaseUrl, SB.supabaseKey, { auth: { persistSession: false, storageKey: 'x' } }); return (await c.auth.signInWithPassword({ email: e, password: m })).data.session; }, [email, MDP]);
  frais.on('dialog', d => d.accept());
  await frais.goto('/#access_token=' + s.access_token + '&refresh_token=' + s.refresh_token + '&expires_in=3600&expires_at=' + s.expires_at + '&token_type=bearer&type=recovery');
  await expect(frais.locator('#c_h')).toHaveText('Nouveau mot de passe', { timeout: 15_000 });
  await expect.poll(() => frais.evaluate(() => !!S)).toBe(true);
  await expect(frais.locator('#c_nvv')).toBeVisible();
  await frais.fill('#c_pw', 'NouveauBatidoc!77'); await frais.fill('#c_pw2', 'NouveauBatidoc!77'); await frais.click('#c_nvv');
  await expect(frais).toHaveURL(/#annonces$/, { timeout: 15_000 });
  const essai = m => frais.evaluate(async ([e, m]) => { const c = supabase.createClient(SB.supabaseUrl, SB.supabaseKey, { auth: { persistSession: false, storageKey: 'y' } }); return !(await c.auth.signInWithPassword({ email: e, password: m })).error; }, [email, m]);
  expect(await essai(MDP)).toBe(false);
  expect(await essai('NouveauBatidoc!77')).toBe(true);
  nouveaux.push(frais); nouveaux.splice(nouveaux.indexOf(page), 1);
});

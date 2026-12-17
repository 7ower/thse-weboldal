/* Fotófal – Supabase kapcsolat.
 * A Supabase projekt létrehozása után ide kell beírni a két értéket
 * (Supabase → Project Settings → API / API Keys):
 *   url:   a Project URL, pl. 'https://abcdefgh.supabase.co'
 *   kulcs: a "publishable" (vagy régi néven "anon public") kulcs
 * Ez a kulcs NYILVÁNOS, nyugodtan lehet a weboldalon: a jogosultságokat
 * az adatbázis szabályai (supabase/sportbal.sql) védik.
 * A "secret" / "service_role" kulcsot SOHA ne írd ide!
 *
 * Amíg üres, az oldalak "hamarosan" állapotot mutatnak.
 * Kipróbálás valódi háttér nélkül: fotok.html?demo
 */
window.FOTOFAL_CONFIG = {
  url: '',
  kulcs: '',
  // Az oldal nyilvános címe (a QR-kódokhoz)
  oldal: 'https://taktaharkanyise.hu/fotok.html'
};

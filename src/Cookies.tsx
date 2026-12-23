import { t } from './words';
// Both answers are equally easy. The choice can be changed with the link at the bottom of every page.
export default function Cookies({ choose }: { choose: (yes: boolean) => void }) {
  return <section className="site-cookies" aria-label={t('cookies')}>
    <p>{t('cookiesText')} <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">{t('cookiesMore')}</a></p>
    <div>
      <button type="button" className="site-button" onClick={() => choose(false)}>{t('cookiesNo')}</button>
      <button type="button" className="site-button" onClick={() => choose(true)}>{t('cookiesYes')}</button>
    </div>
  </section>;
}

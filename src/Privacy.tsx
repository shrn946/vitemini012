// The privacy policy. Keep it true: change it whenever the site stores or shares something new, and change the date with it.
export const updated = '30 December 2026';
const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;
export default function Privacy({ facebook, settings }: { facebook: string; settings: () => void }) {
  return <div className="site-wrap site-policy">
    <h2>The short version</h2>
    <ul>
      <li>You can watch everything without an account.</li>
      <li>We count visits with Google Analytics only if you press Accept.</li>
      <li>We show no ads on this website, and we do not sell your information.</li>
      <li>You can ask us to delete your account or your email address at any time.</li>
    </ul>
    <h2>What we keep</h2>
    <h3>If you make an account</h3>
    <p>Your email address, your password in a scrambled form that we cannot read, the name and colour you choose, the videos you like, and the dates you joined and last signed in. We use this to run your account, and we get a notice when someone registers.</p>
    <h3>If you subscribe</h3>
    <p>Your email address and the date you signed up, so that we can send you a welcome email and news about new videos. Every email has an Unsubscribe link.</p>
    <h3>If you write to us</h3>
    <p>Your name, your email address and your message, so that we can answer you. The contact form sends them to our email inbox. To stop misuse of the form, we also note when a message was sent, with a code made from your email address. On the Contact page, Vercel also looks at technical details of your browser to tell people from bots.</p>
    <h3>In your browser</h3>
    <p>Your sign-in, your sound and autoplay choices, your answer about cookies, and which older videos you were shown, so that you see different ones next time. The website needs these to work the way you set it.</p>
    <h3>While a page is open</h3>
    <p>An open page tells Supabase that it is there, so that we can see how many people are on the website right now. No name, account or cookie goes with it, and we save nothing. Like any web request, it reaches Supabase from your IP address.</p>
    <h2>Google Analytics</h2>
    <p>If you press Accept, Google sets cookies whose names start with _ga. They tell us which pages and videos people open, roughly where visitors are, what kind of device they use and which site they came from. Google's advertising features are switched off. If you press No thanks, nothing is sent to Google Analytics. <Out to="https://policies.google.com/technologies/partner-sites">How Google uses this information</Out></p>
    <p><button type="button" className="site-button" onClick={settings}>Change your cookie choice</button></p>
    <h2>Videos from Facebook</h2>
    <p>Our videos are stored by Facebook. When one plays here, also as a short preview, your browser gets it from Facebook, so Facebook receives your IP address and details about your browser. <Out to="https://www.facebook.com/privacy/policy/">Facebook's privacy policy</Out></p>
    <p>The share buttons send nothing until you press one. The site you choose then follows its own rules.</p>
    <h2>Who helps us run the website</h2>
    <p>Vercel hosts the website, Supabase stores accounts, likes and email addresses, and Resend sends our emails and receives the ones you send us, so it gets your address and your message. Like any web host, they handle technical details such as your IP address to deliver the site and keep it safe. These companies, Google and Facebook may handle information in other countries, including the United States.</p>
    <h2>Children</h2>
    <p>Our cartoons are for the whole family, and nobody needs an account to watch them. Accounts and email sign-ups are only for people aged 13 or over, or older where their country asks for it. If your child has given us an email address or written to us, tell us and we will delete it.</p>
    <h2>How long we keep it, and your choices</h2>
    <p>We keep your account and your email address until you ask us to delete them. The same goes for messages you send us. You can also ask for a copy of what we have about you, ask us to correct it, or stop our emails. We answer within 30 days. If you are not happy with our answer, you can complain to the data protection office in your country.</p>
    <h2>Contact us</h2>
    <p>MiniGiggles runs this website. Write to <a href="mailto:hello@theminigiggles.com">hello@theminigiggles.com</a> or send us a message on <Out to={facebook}>our Facebook Page</Out>. Tell us which email address you used here, but never send your password.</p>
    <h2>Changes</h2>
    <p>When something changes, we update this page and the date at the top.</p>
  </div>;
}

// The Contact and Terms pages. Keep the terms true, and change the date with them.
export const termsDate = '24 December 2026';
const mail = 'hello@theminigiggles.com';
const Mail = () => <a href={'mailto:' + mail}>{mail}</a>;
const Page = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

export function Contact({ facebook }: { facebook: string }) {
  return <div className="site-wrap site-policy">
    <h2>Send us an email</h2>
    <p>Write to <Mail />, in English or in Urdu.</p>
    <p><a className="site-button hot" href={'mailto:' + mail}>Write an email</a></p>
    <h2>Send us a message on Facebook</h2>
    <p>You can also reach us on <Page to={facebook}>our Facebook Page</Page>. Comments under a video are fine for a joke, but a message is better for a question.</p>
    <h2>What to write</h2>
    <ul>
      <li><strong>Something does not work:</strong> tell us which page it is, and whether you use a phone or a computer.</li>
      <li><strong>An idea for a video or a story:</strong> we would love to hear it. A line that your own family laughs about is a good start.</li>
      <li><strong>Your account or our emails:</strong> write from the address you used here. Never send us your password.</li>
      <li><strong>Our videos, stories or pictures:</strong> if you want to use one, or if you think that one of them uses something of yours, send us its link.</li>
      <li><strong>Working together:</strong> tell us who you are and what you have in mind.</li>
    </ul>
    <h2>For children</h2>
    <p>Please ask a parent or another adult to write to us for you.</p>
  </div>;
}

export function Terms({ facebook }: { facebook: string }) {
  return <div className="site-wrap site-policy">
    <h2>The short version</h2>
    <ul>
      <li>Watch, read and share as much as you like. It is free.</li>
      <li>Share the link. Please do not upload our work again as your own.</li>
      <li>Everything here is made for fun, so please do not take it as advice.</li>
    </ul>
    <h2>About these terms</h2>
    <p>MiniGiggles runs this website. These terms apply when you use it. If you do not agree with them, please do not use the website.</p>
    <h2>Our videos, stories and pictures</h2>
    <p>They belong to MiniGiggles, or to others who let us use them. You may watch and read them here, and share links to them anywhere. Please ask us first if you want to copy them, change them, upload them somewhere else or earn money with them.</p>
    <h2>Made with AI</h2>
    <p>Our videos and pictures are made with AI tools, and we also use AI to help us write. The characters are not real people. If one of them looks or sounds like somebody you know, that is by chance.</p>
    <h2>For fun only</h2>
    <p>The doctor in our cartoons is not a real doctor, and the advice in our jokes is not real advice. Please ask someone qualified about your health, your money or the law.</p>
    <h2>Your account</h2>
    <p>You can use the website without an account. If you make one, you must be at least 13, or older where your country asks for it. Use your own email address and keep your password to yourself. You can ask us to delete your account at any time. We may close an account that is used to harm the website or other people.</p>
    <h2>Please do not</h2>
    <ul>
      <li>try to break into the website or other people's accounts,</li>
      <li>use programs that load so many pages that the website becomes slow for others,</li>
      <li>use the website for anything that is against the law.</li>
    </ul>
    <h2>Other websites</h2>
    <p>Our videos are stored by Facebook, and we link to other websites such as TikTok and Instagram. They have their own rules, and we are not responsible for what happens there.</p>
    <h2>When something goes wrong</h2>
    <p>We try to keep the website working and correct, but we cannot promise that it is always available or free of mistakes. As far as the law allows, we are not responsible for loss or damage that comes from using it. These terms do not take away any rights that the law of your country gives you.</p>
    <h2>Your information</h2>
    <p>Our <a href="/privacy">privacy policy</a> explains what we keep about visitors and why.</p>
    <h2>Changes</h2>
    <p>When these terms change, we update this page and the date at the top.</p>
    <h2>Questions</h2>
    <p>Write to <Mail /> or send us a message on <Page to={facebook}>our Facebook Page</Page>. All the ways to reach us are on the <a href="/contact">Contact page</a>.</p>
  </div>;
}

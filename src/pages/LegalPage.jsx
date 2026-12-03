import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "../components/layout/Logo";

// Starting-point templates. Review them (ideally with a lawyer) before taking
// payments, and update LAST_UPDATED whenever the text changes.
const LAST_UPDATED = "3 December 2026";
const CONTACT = "support@pinstack.xyz";

const H = ({ children }) => (
  <h2 className="mt-10 text-lg font-semibold tracking-tight text-surface-900 dark:text-surface-50">{children}</h2>
);
const P = ({ children }) => <p className="mt-3 leading-7">{children}</p>;
const UL = ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-6 leading-7">{children}</ul>;
const Mail = () => (
  <a href={`mailto:${CONTACT}`} className="font-medium text-primary-600 hover:underline dark:text-primary-400">
    {CONTACT}
  </a>
);

const Privacy = () => (
  <>
    <P>
      This policy explains what Pinstack (“we”, “us”) collects when you use pinstack.xyz, why, and the choices you
      have. We keep it short because we collect as little as we can.
    </P>

    <H>What we collect</H>
    <UL>
      <li>
        <strong>Account details:</strong> your email address, and your name and profile photo if you sign in with
        Google.
      </li>
      <li>
        <strong>Content you create:</strong> boards, tasks, idea folders, canvases, comments, and the images, videos
        and files you upload.
      </li>
      <li>
        <strong>Sharing details:</strong> the email addresses you invite to a folder, and their roles.
      </li>
      <li>
        <strong>Technical data:</strong> sign-in timestamps and the logs our infrastructure provider keeps to run and
        secure the service.
      </li>
    </UL>
    <P>
      Your theme preference and canvas positions are stored only in your browser. We don't use advertising or
      tracking cookies.
    </P>

    <H>How we use it</H>
    <UL>
      <li>To run Pinstack: sign you in, save and sync your work, and show shared folders to the people you invited.</li>
      <li>To keep the service secure and prevent abuse, including enforcing storage limits.</li>
      <li>To answer you when you contact us.</li>
    </UL>
    <P>We do not sell your data, and we do not use your content to train AI models.</P>

    <H>Who processes it</H>
    <P>
      Pinstack runs on Google Firebase (Authentication, Cloud Firestore and Hosting), operated by Google LLC, which
      stores and processes data on our behalf. Embedded content you add to a canvas (for example YouTube, Vimeo,
      Spotify or Figma) is loaded from those providers, and their own privacy policies apply. People you share a
      folder with can see that folder's contents.
    </P>

    <H>Retention and deletion</H>
    <P>
      We keep your data while your account exists. You can delete your content at any time inside the app. To delete
      your account and everything in it, email <Mail /> from the address you sign in with, and we'll do it within 30
      days.
    </P>

    <H>Your rights</H>
    <P>
      Depending on where you live, you may have the right to access, correct, export or delete your personal data, or
      to object to how we use it. Email <Mail /> and we'll help.
    </P>

    <H>Children</H>
    <P>Pinstack isn't meant for children under 13, and we don't knowingly collect their data.</P>

    <H>Changes</H>
    <P>
      If we change this policy, we'll update the date at the top. If the changes are significant, we'll let you know
      in the app or by email.
    </P>

    <H>Contact</H>
    <P>
      Questions about privacy: <Mail />.
    </P>
  </>
);

const Terms = () => (
  <>
    <P>
      These terms are the agreement between you and Pinstack (“we”, “us”) for using pinstack.xyz. By creating an
      account or using Pinstack, you agree to them.
    </P>

    <H>Your account</H>
    <P>
      You're responsible for keeping your sign-in secure and for activity on your account. Give us an email address
      you can access; we use it for sign-in and important notices.
    </P>

    <H>Your content</H>
    <P>
      You own what you create and upload. You give us permission to store, process and display it only so that we
      can run Pinstack for you and for the people you share it with. You confirm you have the rights to anything you
      upload.
    </P>

    <H>Acceptable use</H>
    <P>Don't use Pinstack to:</P>
    <UL>
      <li>upload illegal content, or content that infringes someone else's rights;</li>
      <li>harass people, send spam, or distribute malware;</li>
      <li>get around storage limits, probe or overload the service, or access data that isn't yours.</li>
    </UL>
    <P>We may remove content or suspend accounts that break these rules.</P>

    <H>Storage limits</H>
    <P>
      Free accounts include limited storage for uploaded files. Current limits are shown in Settings and may change.
    </P>

    <H>Paid plans</H>
    <P>
      If we offer paid plans, their price and billing terms will be shown before you buy, and payments will be
      handled by our payment provider.
    </P>

    <H>Availability</H>
    <P>
      Pinstack is provided “as is”. We work to keep it available and your data safe, but we can't promise it will be
      uninterrupted or error-free. Keep copies of anything you can't afford to lose.
    </P>

    <H>Liability</H>
    <P>
      To the extent the law allows, we aren't liable for indirect or consequential losses, and our total liability
      to you is limited to the amount you paid us in the 12 months before the claim.
    </P>

    <H>Ending your account</H>
    <P>
      You can stop using Pinstack at any time and ask us to delete your account by emailing <Mail />. We may suspend
      or close accounts that break these terms.
    </P>

    <H>Changes</H>
    <P>
      We may update these terms. We'll change the date at the top, and tell you in advance about significant
      changes. Continuing to use Pinstack after that means you accept the new terms.
    </P>

    <H>Contact</H>
    <P>
      Questions about these terms: <Mail />.
    </P>
  </>
);

const PAGES = {
  privacy: { title: "Privacy Policy", Body: Privacy },
  terms: { title: "Terms of Service", Body: Terms },
};

const LegalPage = ({ kind }) => {
  const { title, Body } = PAGES[kind];
  useEffect(() => {
    document.title = `${title} · Pinstack`;
    return () => {
      document.title = "Pinstack";
    };
  }, [title]);

  return (
    <div className="min-h-dvh bg-white dark:bg-surface-950">
      <header className="border-b border-surface-200 dark:border-surface-800">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <LogoMark />
            <span className="text-[15px] font-semibold tracking-tight text-surface-900 dark:text-surface-50">
              Pin<span className="text-primary-600 dark:text-primary-400">stack</span>
            </span>
          </Link>
          <nav className="flex gap-4 text-sm text-surface-500">
            <Link to="/privacy" className="hover:text-surface-900 dark:hover:text-surface-100">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-surface-900 dark:hover:text-surface-100">
              Terms
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 text-[15px] text-surface-700 sm:px-6 dark:text-surface-300">
        <h1 className="text-3xl font-semibold tracking-tight text-surface-900 dark:text-surface-50">{title}</h1>
        <p className="mt-2 text-sm text-surface-500">Last updated {LAST_UPDATED}</p>
        <Body />
      </main>
    </div>
  );
};

export default LegalPage;

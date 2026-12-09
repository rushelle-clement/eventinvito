// The Privacy Policy (/privacy) and Terms of Use (/terms): plain-language pages linked from the
// footer and the sign-up page. They describe how the site actually works (what's stored, where,
// for how long, payments by bank transfer switched on by hand), so keep them in step with it.
// Not legal advice: have them read by a lawyer when you can.

import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import ContactLine from '../components/ContactLine'

const UPDATED = '7 December 2026'

function Page({ title, intro, children }) {
  useEffect(() => {
    document.title = `${title} · EventInvito`
  }, [title])
  return (
    <div className="mx-auto max-w-3xl px-margin-mobile py-12 md:px-margin md:py-16">
      <p className="text-label-md text-gold-text uppercase">EventInvito</p>
      <h1 className="mt-2 font-serif text-display-mobile text-espresso md:text-[44px] md:leading-[52px]">{title}</h1>
      <p className="mt-2 text-body-sm text-on-surface-variant">Last updated {UPDATED}</p>
      <p className="mt-6 text-body-lg text-on-surface-variant">{intro}</p>
      <div className="mt-8 space-y-8">{children}</div>
      <div className="mt-12 rounded-xl border border-bone bg-white p-6">
        <p className="text-title-md text-espresso">Questions?</p>
        <p className="mt-1 text-body-md text-on-surface-variant">Contact us and we’ll answer as soon as we can.</p>
        <ContactLine className="mt-3 text-body-md" />
      </div>
    </div>
  )
}

function Part({ title, id, children }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="font-serif text-headline-sm text-espresso">{title}</h2>
      <div className="mt-3 space-y-3 text-body-md text-on-surface-variant">{children}</div>
    </section>
  )
}

const List = ({ children }) => <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
const B = ({ children }) => <strong className="text-espresso">{children}</strong>

export function PrivacyPolicy() {
  return (
    <Page
      title="Privacy Policy"
      intro="EventInvito helps couples and hosts make online invitations, send each guest a personal link and collect replies. This page explains what information we keep, why, who can see it, and how to have it removed."
    >
      <Part title="What we collect">
        <p>
          <B>From you (the host):</B>
        </p>
        <List>
          <li>Your name, email address and password. The password is stored only in a scrambled form that can’t be read back, not even by us.</li>
          <li>What you put on your invitation: names, dates, venues, wording, photos, a logo and any music you upload.</li>
          <li>Your package, and the fact that a payment was received. Payments are made by bank transfer; we keep the receipt you send us on WhatsApp, not your bank card details.</li>
        </List>
        <p>
          <B>About your guests</B>, entered by you:
        </p>
        <List>
          <li>Each guest’s name (and the name written on the invitation), and if you add them, a phone number, email address, group and a private note.</li>
          <li>Their reply (attending or not attending) and when it was made.</li>
          <li>When they first and last opened their invitation, and how many times — so you can see who hasn’t opened it yet.</li>
        </List>
        <p>
          We don’t use advertising or tracking cookies. Your browser keeps a sign-in key so you stay signed in, and your guests’ browsers keep nothing that identifies them.
        </p>
      </Part>

      <Part title="Why we use it">
        <List>
          <li>To show your invitation to your guests, with each guest’s own name on it.</li>
          <li>To give you your guest list, replies and opening details.</li>
          <li>To run your account: signing in, password reset emails, switching on the package you paid for, and answering your questions.</li>
          <li>To keep the service safe, e.g. stopping someone from guessing links or misusing a free card.</li>
        </List>
        <p>We never sell your information or your guests’ information, and we don’t send marketing messages to your guests.</p>
      </Part>

      <Part title="Who can see it">
        <List>
          <li>
            <B>Your guests</B> see only the invitation, with their own name. They can’t see your guest list, other guests or anyone’s reply.
          </li>
          <li>
            <B>You</B> see your guest list and replies. Keep your account password and your guests’ links private: anyone with a guest’s link can open that guest’s invitation.
          </li>
          <li>
            <B>EventInvito</B> can see accounts and invitations to provide the service, check payments and help when you ask.
          </li>
          <li>
            <B>Our service providers</B>, only to run the site for us: MongoDB Atlas (database), Cloudinary (photos, logos and music), Render and Vercel (hosting) and Brevo (password reset emails). Their servers may be
            outside Sri Lanka.
          </li>
        </List>
        <p>When you send a guest their link on WhatsApp, the message goes from your own WhatsApp account; WhatsApp’s own privacy terms apply to it.</p>
      </Part>

      <Part title="Your guests’ information">
        <p>
          You add your guests’ details, so please only add what you need (a name is enough; a phone number helps you send the link) and let your guests know you’re using EventInvito for your invitations if they
          ask. If a guest asks to be removed, remove them from your list — their link stops working at once — or ask us to do it.
        </p>
      </Part>

      <Part title="How long we keep it">
        <List>
          <li>Your invitation stays online for guests until the day after your event (or your last ceremony). After that, guests see a short note instead.</li>
          <li>
            <B>Guests’ phone numbers and email addresses are deleted automatically 60 days after the event.</B> Their names and replies stay, so you can still look back at who came.
          </li>
          <li>Your account, invitations and guest lists stay in your account so you can look back at them, until you ask us to delete them.</li>
          <li>When you remove a guest or a photo, it’s deleted. Copies in our providers’ backups are cleared over time.</li>
        </List>
      </Part>

      <Part title="Your choices">
        <p>You can see and change your invitation and guest list at any time. To get a copy of your information, correct something you can’t change yourself, or delete your account and everything in it, contact us — we’ll do it and confirm when it’s done.</p>
      </Part>

      <Part title="Keeping it safe">
        <p>
          Guest links are long and random, so they can’t be guessed, and they’re stored encrypted. Guests’ phone numbers, email addresses and notes are also stored encrypted, so a copy of the database alone
          doesn’t reveal them. Connections to the site are encrypted. No system is perfectly secure, but we work to protect
          your information and will tell you if something goes wrong that affects you.
        </p>
      </Part>

      <Part title="Changes">
        <p>If we change this policy, we’ll update this page and the date at the top. For important changes, we’ll let account holders know.</p>
      </Part>

      <p className="text-body-sm text-on-surface-variant">
        See also our{' '}
        <Link to="/terms" className="font-semibold text-gold-text underline underline-offset-4">
          Terms of Use
        </Link>
        .
      </p>
    </Page>
  )
}

export function TermsOfUse() {
  return (
    <Page
      title="Terms of Use"
      intro="These terms explain how EventInvito works and what we and you agree to when you use it. By creating an account or using the site, you accept them."
    >
      <Part title="The service">
        <p>
          EventInvito lets you create an online invitation, give each guest a personal link, and collect replies. Printed Cards adds one QR code to your paper cards so guests can reply online. Designs, features and
          prices are described on the{' '}
          <a href="/#pricing" className="font-semibold text-gold-text underline underline-offset-4">
            Pricing
          </a>{' '}
          section and the{' '}
          <Link to="/help" className="font-semibold text-gold-text underline underline-offset-4">
            Help
          </Link>{' '}
          page.
        </p>
      </Part>

      <Part title="Your account">
        <List>
          <li>Give your real name and an email address you use, and keep your password to yourself. You’re responsible for what’s done in your account.</li>
          <li>Each person or couple may have one account. The first invitation is free (Simple Card) once per couple; we may remove free cards from accounts made to get more than one.</li>
        </List>
      </Part>

      <Part title="Packages and payment">
        <List>
          <li>Packages are paid once, per invitation. A package belongs to that one invitation and its event; it can’t be moved to another event.</li>
          <li>
            You pay by bank transfer: contact us on WhatsApp for our bank details, pay, and send us a photo of the receipt. <B>A package works only after we’ve received and checked your payment</B>; we then switch it
            on.
          </li>
          <li>An invitation with a Premium design can’t be published until its package is switched on.</li>
          <li>Upgrades are to a higher package, at that package’s full price.</li>
          <li>
            <B>Refunds:</B> once a package has been switched on, payments aren’t refunded, except where we can’t provide what you paid for. If you paid by mistake or for the wrong package and haven’t used it yet,
            contact us and we’ll sort it out.
          </li>
          <li>
            <B>Signature (custom design):</B> see Custom designs below.
          </li>
        </List>
      </Part>

      <Part title="Custom designs" id="custom-designs">
        <p>
          These apply to an invitation design we make for you (Signature).{' '}
          <Link to="/custom-design" className="font-semibold text-gold-text underline underline-offset-4">
            How custom designs work
          </Link>
          .
        </p>
        <List>
          <li>
            <B>Your brief is final once the advance is paid.</B> Before paying, send us everything you want (theme, colours, style, layout ideas, photos and wording); we send you a summary to confirm. We design
            exactly that brief. A new theme or a different concept is a new design with a new quote.
          </li>
          <li>
            <B>Price.</B> The price depends on the design and is quoted for each request. It includes the Signature package for one invitation. The price we confirm on WhatsApp before work starts is the price you pay.
          </li>
          <li>
            <B>50% advance before we start.</B> Work starts after the advance is paid. The advance payment is non-refundable.
          </li>
          <li>
            <B>Your package can’t be changed after the advance is paid.</B> A custom design is made on the Signature package, and once the advance is paid it can’t be moved to another package.
          </li>
          <li>
            <B>Time.</B> The first preview is ready in about 3–5 working days, counted from when we have the advance and all your material. Material sent late moves the date.
          </li>
          <li>
            <B>Two rounds of changes are included</B>, for adjusting the design we made (colours, sizes, positions and small details). One round is one message with all its changes. More rounds are charged
            extra, quoted first. Changing your names, date, venue, wording, photos or music is not a round: you do it yourself in your account.
          </li>
          <li>
            <B>Only the design is custom.</B> The features stay as in Signature; we don’t build new features or change how the invitation works for one couple.
          </li>
          <li>
            <B>Final payment.</B> Until the remaining 50% is paid, your invitation shows a “Sample” watermark and can’t be published. After we’ve checked the receipt, we switch Signature on and you can publish.
          </li>
          <li>Only send photos, logos and artwork you own or are allowed to use. We can’t include cartoon characters, brand logos or other people’s artwork.</li>
          <li>
            After your event, we may add the design to our public gallery for other couples. Your names, photos and details are never included.
          </li>
        </List>
      </Part>

      <Part title="What you put on your invitation">
        <List>
          <li>You’re responsible for the names, wording, photos, logo and music you add, and for having the right to use them. Only upload music you own or have a licence for.</li>
          <li>Only add guests you’re inviting, with the details you need to invite them.</li>
          <li>Don’t use EventInvito for anything unlawful, misleading or offensive, to send spam, or to pretend to be someone else. We may remove such content or close the account.</li>
        </List>
      </Part>

      <Part title="After publishing">
        <List>
          <li>You can change the date, time, venue, wording, photos and music at any time. To keep guest links trustworthy, names can only get small spelling fixes once published; contact us if a name really needs to change.</li>
          <li>Your invitation stays online until the day after your event (or last ceremony); after that, guests see a short note. Your guest list and replies stay in your account.</li>
          <li>An invitation can’t be published again for a new event after its event has taken place.</li>
        </List>
      </Part>

      <Part title="Our designs">
        <p>The invitation designs, artwork and the site itself belong to EventInvito. You may use them for your own event’s invitation and share it with your guests, but not copy or resell them.</p>
      </Part>

      <Part title="Availability and responsibility">
        <List>
          <li>We work to keep EventInvito running and your invitation online, but we can’t promise it will never be interrupted (e.g. for maintenance or a provider’s outage).</li>
          <li>Please check your invitation’s details before you send it, and follow up with guests who haven’t replied by the date you need.</li>
          <li>As far as the law allows, we aren’t responsible for indirect losses, and our total responsibility for any problem is limited to what you paid for the invitation concerned.</li>
        </List>
      </Part>

      <Part title="Ending your account">
        <p>You can ask us to close your account and delete your information at any time. We may suspend an account that breaks these terms; if we do, we’ll tell you why.</p>
      </Part>

      <Part title="Changes and law">
        <p>We may update these terms; the date at the top shows the latest version, and we’ll tell account holders about important changes. These terms are governed by the laws of Sri Lanka.</p>
      </Part>

      <p className="text-body-sm text-on-surface-variant">
        See also our{' '}
        <Link to="/privacy" className="font-semibold text-gold-text underline underline-offset-4">
          Privacy Policy
        </Link>
        .
      </p>
    </Page>
  )
}

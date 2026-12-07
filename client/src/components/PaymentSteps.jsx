// How an upgrade gets switched on: it works only after payment. The couple WhatsApps EventInvito for
// the bank details, pays, and WhatsApps the payment receipt; the admin then activates it. Shown in the upgrade window, on the
// dashboard card of an invitation waiting for payment, and in the editor.

import { MessageCircle } from 'lucide-react'
import { useSiteConfig } from '../lib/siteConfig'
import { useAuth } from '../context/AuthContext'
import { bankDetailsHref, receiptHref } from '../lib/packages'

// pkg: the package being paid for ({ name, price }); invitationName: e.g. "Amaya & Nuwan"
// button: show the WhatsApp buttons (once the couple has asked)
export default function PaymentSteps({ pkg, invitationName, printed = false, button = true, className = '' }) {
  const { contact } = useSiteConfig()
  const { user } = useAuth()
  const href = pkg && receiptHref(contact, pkg, invitationName, user)
  const bankHref = pkg && bankDetailsHref(contact, pkg, invitationName, user)
  return (
    <div className={`rounded-lg border border-gold/50 bg-white/70 px-3 py-2.5 text-body-sm text-espresso ${className}`}>
      <p className="font-semibold">{printed ? 'Your printed cards switch on only after payment.' : 'Your upgrade works only after payment.'}</p>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-on-surface-variant">
        <li>
          Contact us on WhatsApp — we’ll send you our bank details.
        </li>
        <li>Pay {pkg?.price || 'for the package'} to that account.</li>
        <li>WhatsApp us a photo of your payment receipt.</li>
        <li>{printed ? 'We switch your printed cards on once we’ve checked it.' : 'We switch the upgrade on once we’ve checked it — you’ll see it here.'}</li>
      </ol>
      {button && href && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <a href={bankHref} target="_blank" rel="noopener noreferrer" className="btn-secondary inline-flex w-full items-center justify-center gap-1.5 px-4 py-1.5 text-body-sm sm:w-auto">
            <MessageCircle size={15} aria-hidden="true" /> Get bank details
          </a>
          <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex w-full items-center justify-center gap-1.5 px-4 py-1.5 text-body-sm sm:w-auto">
            <MessageCircle size={15} aria-hidden="true" /> Send receipt
          </a>
        </div>
      )}
    </div>
  )
}

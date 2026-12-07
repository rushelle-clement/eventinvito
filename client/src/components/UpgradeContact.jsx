// "Questions about upgrading? Contact us on WhatsApp" — shown everywhere an upgrade is offered.
// Opens WhatsApp with a message ready to send (the number is the site's contact phone).

import { MessageCircle } from 'lucide-react'
import { useSiteConfig } from '../lib/siteConfig'
import { toWhatsAppNumber } from '../lib/share'

// inline: inside a paragraph (renders a block <span> instead of a <p>)
export default function UpgradeContact({ className = '', inline = false, text = 'Questions about upgrading?', message = 'Hi EventInvito, I’d like to know about upgrading my invitation.' }) {
  const { contact } = useSiteConfig()
  const phone = toWhatsAppNumber(contact?.phone)
  if (!phone) return null
  const Tag = inline ? 'span' : 'p'
  return (
    <Tag className={`text-body-sm text-on-surface-variant ${inline ? 'block' : ''} ${className}`}>
      {text}{' '}
      <a
        href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-semibold text-gold-text underline underline-offset-4"
      >
        <MessageCircle size={14} aria-hidden="true" /> Contact us on WhatsApp
      </a>
    </Tag>
  )
}

// "Contact us": a WhatsApp link to the phone set on the server (CONTACT_PHONE), and the email
// (CONTACT_EMAIL) if there is one. The phone number itself is never shown on the site.

import { Mail, MessageCircle } from 'lucide-react'
import { useSiteConfig } from '../lib/siteConfig'
import { toWhatsAppNumber } from '../lib/share'

export default function ContactLine({ className = '' }) {
  const { contact } = useSiteConfig()
  if (!contact?.email && !contact?.phone) return null
  const whatsapp = toWhatsAppNumber(contact.phone)
  return (
    <p className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}>
      {contact.email && (
        <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 font-semibold text-gold-text underline underline-offset-4">
          <Mail size={15} aria-hidden="true" /> {contact.email}
        </a>
      )}
      {contact.phone && (
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-gold-text underline underline-offset-4">
          <MessageCircle size={15} aria-hidden="true" /> Contact us
        </a>
      )}
    </p>
  )
}

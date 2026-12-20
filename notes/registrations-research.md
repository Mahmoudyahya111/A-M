# Registrations an Egyptian clothing business can need - research notes for the Tax tab

Collected 20 Dec 2026 for the "every possible registration" section he asked for. Each line: what it is,
who issues it, what it gives him, whether it applies now / later / not at all, and the source seen.
Nothing here is built yet. Build as a new sub-tab under Money > Tax, English + Arabic, each row citing
its issuer, in the same shape as the existing "Not applicable" table.

1. Commercial register (السجل التجاري) - number he already has a box for in Tax > Settings.
   Issuer: Commercial Registry offices under the Internal Trade Development Authority (ITDA / جهاز تنمية
   التجارة الداخلية); extract can be ordered from the ITDA portal (itda.gov.eg/registry.aspx).
   Gives: the legal existence of the business and the register number that every other paper asks for.
   Applies: now (any activity), and again when the company is registered (a company gets its own entry).
   Record: number + issue date in Tax > Settings (crn).

2. Tax card / tax registration number (البطاقة الضريبية) - number he has a box for (trn).
   Issuer: Egyptian Tax Authority. Unified Tax Procedures Law 206/2020, registration requested within
   30 days of starting an activity or becoming subject to VAT (art 25 per secondary source; verify art
   number against the law text at eg.andersen.com Law 206/2020 PDF before printing the article).
   Gives: the 9-digit number that must appear on every invoice.
   Applies: now.
   Record: trn.

3. VAT registration - the Tax tab already covers the 500,000 EGP threshold and the 14% rate.
   Issuer: ETA; VAT Law 67/2016 art 16. Gives: a VAT number and the right/obligation to charge and
   reclaim VAT. Applies: later, at 500,000 of taxable sales in 12 months.
   Record: vat_no.

4. Chamber of Commerce membership / practice certificate (عضوية الغرفة التجارية / شهادة مزاولة النشاط).
   Issuer: the Federation of Egyptian Chambers of Commerce through the local chamber. Needed for
   importing, for some registrations, and often asked by suppliers and by GAFI filings.
   Applies: later (the day he imports fabric himself, or is asked for it).
   Record: certificate number + year. NOTE: confirm the current rule and fee with the chamber before
   printing any claim about it; only secondary sources found so far.

5. GAFI incorporation (تأسيس شركة) - the company route he said he will do later.
   Issuer: General Authority for Investment and Free Zones; e-incorporation through gafi.gov.eg, one
   business day, e-signature of the incorporation documents on the portal (Investor Services Centre,
   Investment Law 72/2017 art 21). Gives: the company as a legal person, its commercial register entry
   and its tax card follow.
   Applies: later, his decision (the tab already shows company vs sole proprietor on tax).
   Record: company name, register number, incorporation date.

6. Social insurance file (فتح ملف اشتراك منشأة).
   Issuer: National Authority for Social Insurance (NOSI). Social Insurance Law 148/2019 and its
   executive regulations (Decision 2437/2021) require the employer to open a file at the office for the
   activity's district. Gives: cover for him and for anyone he employs; the tab already estimates the
   contributions when people are entered in Settings.
   Applies: later, the day he employs anyone (and worth checking for the owner himself).
   Record: file number + date.

7. E-signature (التوقيع الإلكتروني).
   Issuer: ITIDA, under Law 15 of 2004; ITIDA licenses the providers and the tokens. Gives: a legally
   recognised signature for e-invoicing, GAFI incorporation and tax filings.
   Applies: later, when he registers the company or joins e-invoicing.
   Record: token serial + expiry.

8. Importers register (سجل المستوردين) - Law 121 of 1982, and the export/import card from GOEIC.
   Applies: only if he imports goods himself rather than buying from a local supplier or factory.
   Currently: not applicable, with that reason.

9. Industrial register (السجل الصناعي) - for a factory/manufacturing premises, not for a brand that has
   its goods made by a licensed factory. Applies: not to him, the factory holds it.

10. Trademark registration (تسجيل العلامة التجارية) - TELEGANT as a mark.
    Issuer: the Trademarks Office at the Internal Trade Development Authority, Law 82/2002.
    Applies: worth doing, not a tax registration; list it with the reason and the office.
    Record: application and registration numbers.

Also to verify before building (do not print without a source):
- Whether a data-protection notification under Law 151/2020 applies to a small online shop.
- The exact article in Law 206/2020 that sets the 30-day registration window (secondary sources say
  art 25; the law text should be read).
- Chamber of Commerce membership: mandatory or not for a purely online retailer.

KYB documents: not built. A safe store needs a private bucket, owner-only policy, no public or
guessable URL, and server-side checks - the same standard as the InstaPay receipts. Decide before
building; if it cannot be done to that standard in this repo, leave it out as he asked.

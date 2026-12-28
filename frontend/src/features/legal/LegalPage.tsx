import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { productName } from '@/app/product';
import { BrandMark } from '@/components/shared/BrandMark';
import { RadioGroup } from '@/components/ui/Radio';
import { texts, type Language, type Paper } from './texts';

/** Open to everyone, signed in or not. */
export function LegalPage({ paper }: { paper: Paper }) {
  const [language, setLanguage] = useState<Language>(navigator.language.startsWith('sw') ? 'sw' : 'en');
  const text = texts[paper][language];
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex items-center gap-3 font-semibold tracking-tight">
        <BrandMark className="size-9" />
        {productName}
      </div>
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover">
        <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
        Back
      </Link>
      <div className="mt-6 max-w-xs">
        <RadioGroup
          label="Language"
          hideLabel
          look="cards"
          value={language}
          onChange={setLanguage}
          options={[
            { value: 'en', label: 'English' },
            { value: 'sw', label: 'Kiswahili' },
          ]}
        />
      </div>
      <article lang={language}>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight">{text.title}</h1>
        <p className="mt-2 text-sm font-medium text-warning">{text.draft}</p>
        {text.sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="font-semibold">{section.title}</h2>
            {section.lines.map((line) => (
              <p key={line} className="mt-2 text-[15px] leading-7 text-muted">
                {line}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}

export function LegalLinks() {
  return (
    <nav aria-label="Legal" className="mx-auto flex w-full max-w-[400px] gap-6">
      <Link to="/privacy" className="py-2 hover:text-ink">
        Privacy notice
      </Link>
      <Link to="/terms" className="py-2 hover:text-ink">
        Terms of use
      </Link>
    </nav>
  );
}

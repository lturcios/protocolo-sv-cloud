import { Button } from '@/components/ui/button';
import { t } from '@/i18n/es-SV';

export function App() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('app.title')}</h1>
      <p className="max-w-prose text-muted-foreground">{t('app.tagline')}</p>
      <Button type="button">{t('app.getStarted')}</Button>
    </main>
  );
}

import {
  LegalDocumentScreen,
  TERMS_SECTIONS,
} from '@/src/features/auth/screens/LegalDocumentScreen';
import { APP_NAME } from '@/src/constants/app';

export default function TermsRoute() {
  return (
    <LegalDocumentScreen
      title="Terms of Service"
      updated="17 December 2026"
      intro={`These Terms of Service explain the rules for using ${APP_NAME}. Please read them before you create an account.`}
      sections={TERMS_SECTIONS}
    />
  );
}

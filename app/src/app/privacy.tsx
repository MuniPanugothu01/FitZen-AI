import {
  LegalDocumentScreen,
  PRIVACY_SECTIONS,
} from '@/src/features/auth/screens/LegalDocumentScreen';
import { APP_NAME } from '@/src/constants/app';

export default function PrivacyRoute() {
  return (
    <LegalDocumentScreen
      title="Privacy Policy"
      updated="17 December 2026"
      intro={`This Privacy Policy explains what ${APP_NAME} collects, why we collect it, and the choices you have.`}
      sections={PRIVACY_SECTIONS}
    />
  );
}

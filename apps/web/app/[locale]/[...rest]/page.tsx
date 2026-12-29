// Any other address under a language. Without this, Next.js shows a prebuilt 404 page, whose
// scripts have no nonce and would be blocked.
import { notFound } from 'next/navigation';

export { generateMetadata } from '../../../src/pages/not-found';

export default function UnknownPage() {
  notFound();
}

import { createNavigation } from 'next-intl/navigation';
import { routing } from '../config';

// Like next/link and next/navigation, but they add the language to addresses.
export const { Link, usePathname, useRouter } = createNavigation(routing);

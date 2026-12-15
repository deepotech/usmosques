import { generateStateMetadata } from '@/lib/seo/state-city-helpers';
import { StateDirectoryView } from '@/components/state/StateDirectoryView';

export const revalidate = 3600;

export async function generateMetadata() {
  return generateStateMetadata('CT');
}

export default async function ConnecticutDirectoryPage() {
  return <StateDirectoryView stateCode="CT" />;
}

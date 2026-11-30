import { notFound } from 'next/navigation';
import EngineDemoClient from './EngineDemoClient';

export default function EngineDemoPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }
  return <EngineDemoClient />;
}

import React from 'react';

import { AccountButton } from '@/features/auth/components';
import { HomeDemo } from '@/features/home/HomeDemo';

export default function HomeScreen() {
  return <HomeDemo headerRight={<AccountButton />} />;
}

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

async function checkLogin() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );

  const email = process.env.TEST_ADMIN_EMAIL;
  const passwords = [process.env.TEST_ADMIN_PASSWORD].filter(Boolean);
  if (!email || passwords.length === 0) {
    console.error('Error: Set TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD environment variables before running.');
    process.exit(1);
  }
  for (const p of passwords) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: p
    });
    if (!error && data.user) {
      console.log('SUCCESS! Password is:', p);
      return;
    }
  }
  console.log('None of the default passwords matched.');
}

checkLogin().catch(console.error);


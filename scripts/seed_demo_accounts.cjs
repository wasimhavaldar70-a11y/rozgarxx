/**
 * RozgarX Demo & Super Admin Account Provisioning Script
 * Seeds realistic dummy Student (Paid ₹199 & Pending ₹199), Verified Employer,
 * and Super Admin accounts into the configured Supabase Auth + PostgreSQL instance.
 * Passwords can be supplied via DEMO_*_PASSWORD env vars or generated at runtime.
 */

const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(process.cwd(), '.env.local') });
const { createClient } = require('@supabase/supabase-js');
const { Client } = require('pg');

function genPassword(prefix) {
  return `${prefix}!${crypto.randomBytes(4).toString('hex')}9`;
}

async function upsertAuthUser(supabaseAdmin, existingUsers, { email, password, fullName }) {
  const existing = existingUsers.find(u => u.email?.toLowerCase() === email.toLowerCase());
  if (existing) {
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName }
    });
    if (error || !data?.user) throw error || new Error(`Failed updating auth user ${email}`);
    return data.user.id;
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName }
  });
  if (error || !data?.user) throw error || new Error(`Failed creating auth user ${email}`);
  return data.user.id;
}

async function run() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

  if (!supabaseUrl || !serviceKey || !dbUrl) {
    console.error('Error: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, and DIRECT_URL must be set in .env.local.');
    process.exit(1);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const pg = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await pg.connect();

  const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'superadmin@rozgarx.com';
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD || genPassword('Adm');

  const paidStudentEmail = 'student.paid@rozgarx.demo';
  const paidStudentPassword = process.env.DEMO_STUDENT_PASSWORD || genPassword('Stu');

  const pendingStudentEmail = 'student.pending@rozgarx.demo';
  const pendingStudentPassword = process.env.DEMO_STUDENT_PENDING_PASSWORD || genPassword('Stu');

  const empEmail = 'hr@apexauto.demo';
  const empPassword = process.env.DEMO_EMPLOYER_PASSWORD || genPassword('Emp');

  const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) throw listErr;
  const existingUsers = listData?.users || [];

  // 1. Super Admin
  const adminUid = await upsertAuthUser(supabaseAdmin, existingUsers, {
    email: adminEmail,
    password: adminPassword,
    fullName: 'Portal Super Admin'
  });
  await pg.query(
    `INSERT INTO public.profiles (id, user_id, full_name, email, role, mobile, phone_verified)
     VALUES ($1, $1, 'Portal Super Admin', $2, 'super_admin', '+919822000001', true)
     ON CONFLICT (id) DO UPDATE SET role = 'super_admin', email = EXCLUDED.email, full_name = EXCLUDED.full_name, phone_verified = true`,
    [adminUid, adminEmail]
  );

  // 2. Paid Student (₹199 Fee Paid -> Full Access Active)
  const paidUid = await upsertAuthUser(supabaseAdmin, existingUsers, {
    email: paidStudentEmail,
    password: paidStudentPassword,
    fullName: 'Aarav Deshmukh'
  });
  await pg.query(
    `INSERT INTO public.profiles (id, user_id, full_name, email, role, mobile, phone_verified)
     VALUES ($1, $1, 'Aarav Deshmukh', $2, 'candidate', '+919822100199', true)
     ON CONFLICT (id) DO UPDATE SET role = 'candidate', email = EXCLUDED.email, full_name = EXCLUDED.full_name, phone_verified = true`,
    [paidUid, paidStudentEmail]
  );
  let { rows: paidCandRows } = await pg.query(`SELECT id FROM public.candidates WHERE profile_id = $1 LIMIT 1`, [paidUid]);
  let paidCandId;
  if (paidCandRows.length === 0) {
    const ins = await pg.query(
      `INSERT INTO public.candidates (profile_id, full_name, email, mobile, district, city, address, is_discoverable, registration_fee_paid, registration_fee_amount, registration_paid_at)
       VALUES ($1, 'Aarav Deshmukh', $2, '+919822100199', 'Pune', 'Kothrud', 'Kothrud, Pune, Maharashtra', true, true, 199.00, NOW())
       RETURNING id`,
      [paidUid, paidStudentEmail]
    );
    paidCandId = ins.rows[0].id;
    for (const sk of ['React', 'TypeScript', 'SQL', 'Communication']) {
      await pg.query(`INSERT INTO public.candidate_skills (candidate_id, skill_name) VALUES ($1, $2)`, [paidCandId, sk]);
    }
    await pg.query(
      `INSERT INTO public.candidate_education (candidate_id, highest_qualification, degree_name, institute, passing_year, percentage_cgpa)
       VALUES ($1, 'Graduate', 'B.E. Computer Engineering', 'Savitribai Phule Pune University', '2024', '8.3 CGPA')`,
      [paidCandId]
    );
  } else {
    paidCandId = paidCandRows[0].id;
    await pg.query(
      `UPDATE public.candidates SET registration_fee_paid = true, registration_fee_amount = 199.00, registration_paid_at = COALESCE(registration_paid_at, NOW()) WHERE id = $1`,
      [paidCandId]
    );
  }
  await pg.query(
    `INSERT INTO public.candidate_payments (candidate_id, user_id, amount, currency, payment_purpose, payment_gateway, order_id, payment_id, status)
     VALUES ($1, $2, 199.00, 'INR', 'candidate_registration', 'razorpay_test_mode', 'order_demo_paid_199', 'pay_demo_paid_199', 'paid')
     ON CONFLICT (payment_id) DO NOTHING`,
    [paidCandId, paidUid]
  );

  // 3. Pending Fee Student (Pending ₹199 -> Platform Access Gated)
  const pendingUid = await upsertAuthUser(supabaseAdmin, existingUsers, {
    email: pendingStudentEmail,
    password: pendingStudentPassword,
    fullName: 'Sneha Kulkarni'
  });
  await pg.query(
    `INSERT INTO public.profiles (id, user_id, full_name, email, role, mobile, phone_verified)
     VALUES ($1, $1, 'Sneha Kulkarni', $2, 'candidate', '+919822100000', true)
     ON CONFLICT (id) DO UPDATE SET role = 'candidate', email = EXCLUDED.email, full_name = EXCLUDED.full_name, phone_verified = true`,
    [pendingUid, pendingStudentEmail]
  );
  const { rows: pendCandRows } = await pg.query(`SELECT id FROM public.candidates WHERE profile_id = $1 LIMIT 1`, [pendingUid]);
  if (pendCandRows.length === 0) {
    const pendIns = await pg.query(
      `INSERT INTO public.candidates (profile_id, full_name, email, mobile, district, city, address, is_discoverable, registration_fee_paid, registration_fee_amount)
       VALUES ($1, 'Sneha Kulkarni', $2, '+919822100000', 'Kolhapur', 'Kolhapur', 'Rajarampuri, Kolhapur, Maharashtra', true, false, 199.00)
       RETURNING id`,
      [pendingUid, pendingStudentEmail]
    );
    for (const sk of ['Tally Prime', 'GST Billing', 'Excel']) {
      await pg.query(`INSERT INTO public.candidate_skills (candidate_id, skill_name) VALUES ($1, $2)`, [pendIns.rows[0].id, sk]);
    }
  } else {
    await pg.query(
      `UPDATE public.candidates SET registration_fee_paid = false, registration_paid_at = NULL WHERE id = $1`,
      [pendCandRows[0].id]
    );
  }

  // 4. Verified Employer & Sample Jobs
  const empUid = await upsertAuthUser(supabaseAdmin, existingUsers, {
    email: empEmail,
    password: empPassword,
    fullName: 'Rajesh Shinde'
  });
  await pg.query(
    `INSERT INTO public.profiles (id, user_id, full_name, email, role, mobile, phone_verified)
     VALUES ($1, $1, 'Rajesh Shinde', $2, 'employer', '+919822200024', true)
     ON CONFLICT (id) DO UPDATE SET role = 'employer', email = EXCLUDED.email, full_name = EXCLUDED.full_name, phone_verified = true`,
    [empUid, empEmail]
  );
  let { rows: empRows } = await pg.query(`SELECT id FROM public.employers WHERE profile_id = $1 LIMIT 1`, [empUid]);
  let empId;
  if (empRows.length === 0) {
    const ins = await pg.query(
      `INSERT INTO public.employers (profile_id, contact_person, business_email, mobile, is_active)
       VALUES ($1, 'Rajesh Shinde', $2, '+919822200024', true) RETURNING id`,
      [empUid, empEmail]
    );
    empId = ins.rows[0].id;
  } else {
    empId = empRows[0].id;
  }

  let { rows: compRows } = await pg.query(`SELECT id FROM public.companies WHERE employer_id = $1 LIMIT 1`, [empId]);
  let compId;
  if (compRows.length === 0) {
    const ins = await pg.query(
      `INSERT INTO public.companies (employer_id, name, tagline, industry, company_type, district, city, address, contact_email, contact_phone, verification_status)
       VALUES ($1, 'Apex Auto Components Pvt Ltd', 'Precision Engineering in Kolhapur & Pune', 'Manufacturing & Industrial', 'Private Limited', 'Kolhapur', 'Shiroli MIDC', 'Plot E-14, MIDC Shiroli, Kolhapur', $2, '+919822200024', 'Verified')
       RETURNING id`,
      [empId, empEmail]
    );
    compId = ins.rows[0].id;
  } else {
    compId = compRows[0].id;
  }

  const { rows: existingJobs } = await pg.query(`SELECT id, title FROM public.jobs WHERE employer_id = $1`, [empId]);
  let approvedJobId = existingJobs.find(j => j.title === 'Junior Software & ERP Coordinator')?.id;
  if (existingJobs.length === 0) {
    const j1 = await pg.query(
      `INSERT INTO public.jobs (employer_id, company_id, title, category, description, required_skills, education_requirement, experience_min_years, experience_max_years, salary_min, salary_max, salary_type, vacancies, job_type, work_mode, district, city, contact_email, contact_phone, status, is_featured)
       VALUES ($1, $2, 'Junior Software & ERP Coordinator', 'IT & Software', 'Maintain internal web dashboards, ERP modules, and technical reporting across manufacturing units.', '["React", "SQL", "TypeScript", "Excel"]'::jsonb, 'Graduate / B.E. / BCA', 0, 2, 22000, 35000, 'Per Month', 3, 'Full Time', 'On-site', 'Pune', 'Chakan', $3, '+919822200024', 'approved', true)
       RETURNING id`,
      [empId, compId, empEmail]
    );
    approvedJobId = j1.rows[0].id;

    await pg.query(
      `INSERT INTO public.jobs (employer_id, company_id, title, category, description, required_skills, education_requirement, experience_min_years, experience_max_years, salary_min, salary_max, salary_type, vacancies, job_type, work_mode, district, city, contact_email, contact_phone, status, is_featured)
       VALUES ($1, $2, 'CNC Machine Operator', 'Manufacturing & Industrial', 'Operate CNC turning and VMC machines with micrometer quality inspection.', '["CNC", "Machining", "Quality Inspection"]'::jsonb, 'ITI / Diploma Mechanical', 1, 4, 18000, 28000, 'Per Month', 5, 'Full Time', 'On-site', 'Kolhapur', 'Shiroli MIDC', $3, '+919822200024', 'approved', false)`,
      [empId, compId, empEmail]
    );

    await pg.query(
      `INSERT INTO public.jobs (employer_id, company_id, title, category, description, required_skills, education_requirement, experience_min_years, experience_max_years, salary_min, salary_max, salary_type, vacancies, job_type, work_mode, district, city, contact_email, contact_phone, status, is_featured)
       VALUES ($1, $2, 'Accounts & Tally Trainee (Pending Moderation Demo)', 'Accounting & Finance', 'Daily GST invoice reconciliation and vendor ledger management.', '["Tally Prime", "GST Billing", "Excel"]'::jsonb, 'B.Com / Graduate', 0, 1, 15000, 20000, 'Per Month', 2, 'Full Time', 'On-site', 'Kolhapur', 'Kolhapur', $3, '+919822200024', 'pending', false)`,
      [empId, compId, empEmail]
    );
  }

  if (approvedJobId && paidCandId) {
    await pg.query(
      `INSERT INTO public.job_applications (job_id, candidate_id, cover_message, status)
       VALUES ($1, $2, 'Interested in ERP & React coordination opportunity.', 'Shortlisted')
       ON CONFLICT (job_id, candidate_id) DO NOTHING`,
      [approvedJobId, paidCandId]
    );
  }

  console.log('\n================================================================');
  console.log('DEMO & SUPER ADMIN ACCOUNTS PROVISIONED ON LIVE SUPABASE');
  console.log('================================================================');
  console.log(`Super Admin (/admin/login)  : ${adminEmail} | Password: ${adminPassword}`);
  console.log(`Paid Student (₹199 Active)  : ${paidStudentEmail} | Password: ${paidStudentPassword}`);
  console.log(`Unpaid Student (₹199 Gate)  : ${pendingStudentEmail} | Password: ${pendingStudentPassword}`);
  console.log(`Verified Employer           : ${empEmail} | Password: ${empPassword}`);
  console.log('================================================================\n');

  await pg.end();
}

run().catch(err => {
  console.error('Seed error:', err);
  process.exit(1);
});

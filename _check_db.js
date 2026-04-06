const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Read env for keys
const dotenvPath = path.join(__dirname, '.env.local');
const env = fs.readFileSync(dotenvPath, 'utf8').split('\n').reduce((acc, line) => {
  const match = line.match(/^([^=]+)=(.*)$/);
  if (match) acc[match[1]] = match[2].trim();
  return acc;
}, {});

const supabase = createClient(env['NEXT_PUBLIC_SUPABASE_URL'], env['SUPABASE_SERVICE_ROLE_KEY']);

async function updateSchema() {
  console.log('Querying current schema or updating...');
  
  // Try to insert a row with exam_seed and exam_details just to see if they exist
  // Or we can just run a query using the SQL API if available, but Supabase JS doesn't have DDL execution
  // Let's use RPC if possible, or just look at the response of a select
  const { data, error } = await supabase
    .from('exam_submissions')
    .select('*')
    .limit(1);
    
  if (error) {
    console.error('Error:', error);
    return;
  }
  
  console.log('Current row fields:', Object.keys(data[0] || {}).join(', '));
}

updateSchema().catch(console.error);

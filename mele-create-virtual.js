// Sterling Supplier - Auto Mele Virtual Account
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;
const MELE_KEY = process.env.MELE_LIVE_SECRET_KEY;

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || "{}");
    const phone = (body.phone || "").replace(/[^0-9]/g, "");
    const user_id = body.user_id;
    const action = body.action || "create";
    if (!phone) return { statusCode: 400, body: JSON.stringify({ error: "phone required" }) };

    // 1. Check if user already get virtual account for supplier_users
    let check = await fetch(`${SUPABASE_URL}/rest/v1/supplier_users?phone=eq.${phone}&select=*`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
    });
    let existing = await check.json();
    if (existing && existing.length > 0 && existing[0].virtual_account_number) {
      return { statusCode: 200, body: JSON.stringify({
        account_number: existing[0].virtual_account_number,
        bank: existing[0].virtual_account_bank,
        account_name: existing[0].virtual_account_name
      })};
    }

    // 2. Call Mele to create virtual account
    let va = null;
    try {
      let meleRes = await fetch("https://api.mele.com.ng/api/virtual-account/create", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${MELE_KEY}` },
        body: JSON.stringify({ phone, name: "Sterling Supplier " + phone, email: phone + "@supplier.sterling.com" })
      });
      let meleData = await meleRes.json();
      // Mele fit return different field names, we try all
      va = {
        account_number: meleData.account_number || meleData.accountNumber || meleData.data?.account_number || meleData.data?.accountNumber,
        bank: meleData.bank || meleData.bank_name || meleData.data?.bank || "Mele",
        account_name: meleData.account_name || meleData.accountName || meleData.data?.account_name || "Sterling Supplier " + phone
      };
    } catch (e) { console.log("Mele VA error", e); }

    // 3. If Mele never return account yet, save pending - we go retry later
    if (!va || !va.account_number) {
      va = { account_number: "PENDING - " + phone.slice(-6), bank: "Mele - Creating...", account_name: "Sterling Supplier " + phone };
    }

    // 4. Save for supplier_users
    let payload = {
      phone: phone,
      virtual_account_number: va.account_number,
      virtual_account_bank: va.bank,
      virtual_account_name: va.account_name,
      wallet_balance: 0
    };
    if (user_id) payload.id = user_id;

    await fetch(`${SUPABASE_URL}/rest/v1/supplier_users`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(payload)
    });

    return { statusCode: 200, body: JSON.stringify(va) };

  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};

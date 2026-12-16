exports.handler = async (event) => {
  const key = process.env.MELE_TEST_SECRET_KEY || process.env.MELE_LIVE_SECRET_KEY;
  const body = JSON.parse(event.body || '{}');
  const action = body.action || 'balance';
  let url = 'https://api.meledata.ng/api/v1/developer/wallet/balance';
  let method = 'GET'; let payload = null;
  if (action === 'buy-data') { url='https://api.meledata.ng/api/v1/developer/data'; method='POST'; payload={network:body.network||2, plan:body.plan||571, phone:body.phone, reference:'STERLING-'+Date.now()}; }
  if (action === 'buy-airtime') { url='https://api.meledata.ng/api/v1/developer/airtime'; method='POST'; payload={network:body.network||2, phone:body.phone, amount:body.amount||100, reference:'STERLING-'+Date.now()}; }
  const res = await fetch(url,{method,headers:{'Authorization':`Bearer ${key}`,'Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined});
  const data = await res.text();
  return {statusCode:res.status,headers:{'Content-Type':'application/json'},body:data};
};

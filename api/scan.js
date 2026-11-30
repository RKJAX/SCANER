import ccxt from "ccxt";

const EXCHANGES = [
  {id:"binance",name:"Binance",spot:"binance",swap:"binanceusdm"},
  {id:"bybit",name:"Bybit",spot:"bybit",swap:"bybit"},
  {id:"okx",name:"OKX",spot:"okx",swap:"okx"},
  {id:"bitget",name:"Bitget",spot:"bitget",swap:"bitget"},
  {id:"gateio",name:"Gate.io",spot:"gateio",swap:"gateio"},
  {id:"bingx",name:"BingX",spot:"bingx",swap:"bingx"},
  {id:"htx",name:"HTX",spot:"htx",swap:"htx"},
  {id:"kucoin",name:"KuCoin",spot:"kucoin",swap:"kucoinfutures"},
  {id:"mexc",name:"MEXC",spot:"mexc",swap:"mexc"},
  {id:"hyperliquid",name:"Hyperliquid",spot:"hyperliquid",swap:"hyperliquid"},
  {id:"bitmart",name:"BitMart",spot:"bitmart",swap:"bitmart"},
  {id:"xt",name:"XT.com",spot:"xt",swap:"xt"},
  {id:"ourbit",name:"Ourbit",custom:true,spot:true,swap:false},
  {id:"kcex",name:"KCEX",custom:true,spot:true,swap:false},
  {id:"ju",name:"Ju.com",custom:true,spot:true,swap:true},
  {id:"levex",name:"LeveX",custom:true,spot:false,swap:false},
  {id:"edgex",name:"edgeX",custom:true,spot:false,swap:true},
  {id:"aster",name:"ASTER",spot:"aster",swap:"aster"},
  {id:"kraken",name:"Kraken",spot:"kraken",swap:"krakenfutures"},
  {id:"coinbase",name:"Coinbase",spot:"coinbaseexchange",swap:"coinbaseinternational"}
];

const EXCHANGE_LINKS = {
  binance:{spot:"https://www.binance.com/en/trade/{base}_{quote}?type=spot",swap:"https://www.binance.com/en/futures/{base}{quote}"},
  bybit:{spot:"https://www.bybit.com/trade/spot/{base}/{quote}",swap:"https://www.bybit.com/trade/usdt/{base}{quote}"},
  okx:{spot:"https://www.okx.com/trade-spot/{base}-{quote}",swap:"https://www.okx.com/trade-swap/{base}-{quote}-SWAP"},
  bitget:{spot:"https://www.bitget.com/spot/{base}{quote}",swap:"https://www.bitget.com/futures/usdt/{base}{quote}"},
  gateio:{spot:"https://www.gate.com/trade/{base}_{quote}",swap:"https://www.gate.com/futures/USDT/{base}_{quote}"},
  bingx:{spot:"https://bingx.com/en/spot/{base}-{quote}",swap:"https://bingx.com/en-us/perpetual/{base}-{quote}"},
  htx:{spot:"https://www.htx.com/en-us/trade/{base}_{quote}?type=spot",swap:"https://www.htx.com/en-us/futures/linear_swap/exchange#contract_code={base}-{quote}"},
  kucoin:{spot:"https://www.kucoin.com/trade/{base}-{quote}",swap:"https://www.kucoin.com/futures/trade/{base}{quote}M"},
  mexc:{spot:"https://www.mexc.com/exchange/{base}_{quote}",swap:"https://www.mexc.com/futures/{base}_{quote}"},
  hyperliquid:{spot:null,swap:"https://app.hyperliquid.xyz/trade/{base}"},
  bitmart:{spot:"https://www.bitmart.com/trade/en-US?symbol={base}_{quote}",swap:"https://www.bitmart.com/futures/en-US?symbol={base}{quote}"},
  xt:{spot:"https://www.xt.com/en/trade/{base}_{quote}",swap:"https://www.xt.com/en/futures/trade/{base}_{quote}"},
  ourbit:{spot:"https://www.ourbit.com/exchange/{base}_{quote}",swap:null},
  kcex:{spot:"https://www.kcex.com/exchange/{base}_{quote}",swap:null},
  ju:{spot:"https://www.ju.com/trade/{base}_{quote}",swap:"https://www.ju.com/futures/trade/{base}_{quote}"},
  levex:{spot:null,swap:null},
  edgex:{spot:null,swap:"https://app.edgex.exchange/"},
  aster:{spot:"https://www.asterdex.com/en/trade/{base}USDT",swap:"https://www.asterdex.com/en/trade/{base}USDT"},
  kraken:{spot:"https://pro.kraken.com/app/trade/{base}-{quote}",swap:null},
  coinbase:{spot:"https://www.coinbase.com/advanced-trade/spot/{base}-{quote}",swap:"https://international.coinbase.com/trade/{base}-{quote}"}
};

const number = value => {
  if(value===null||value===undefined||value==="")return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};
const normalizeLevels = levels => (Array.isArray(levels) ? levels : [])
  .map(x => Array.isArray(x)?[number(x[0]),number(x[1])]:[number(x?.price),number(x?.quantity??x?.qty)])
  .filter(x => x[0] > 0 && x[1] > 0);
const pairParts = pair => pair.split("/");
const customJson = async (url) => {
  const response = await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(12000)});
  const data = await response.json().catch(()=>null);
  if(!response.ok) throw new Error("HTTP "+response.status);
  if(data?.code!=null&&!["200","0","SUCCESS"].includes(String(data.code).toUpperCase()))throw new Error(data.msg||data.info||data.message||"Биржа вернула ошибку публичного API.");
  return data;
};
const findExchange = id => EXCHANGES.find(x=>x.id===id);

function ccxtInstance(id,marketType){
  const config=findExchange(id);
  const exchangeId=config?.[marketType];
  if(!exchangeId || !ccxt[exchangeId]) throw new Error("Публичный "+(marketType==="spot"?"Spot":"Perpetual")+" API не подключён.");
  return new ccxt[exchangeId]({enableRateLimit:true,timeout:12000,options:{defaultType:marketType==="spot"?"spot":"swap"}});
}

async function fetchCcxt(id,marketType,base,quote){
  const exchange=ccxtInstance(id,marketType);
  try{
    await exchange.loadMarkets();
    const markets=Object.values(exchange.markets||{});
    const market=markets.find(m=>m.base===base&&m.quote===quote&&(marketType==="spot"?m.spot===true:(m.swap===true&&m.settle===quote&&m.linear!==false)));
    if(!market) throw new Error("Пара "+base+"/"+quote+" не найдена в "+(marketType==="spot"?"Spot":"USDT Perpetual")+" рынках.");
    const symbol=market.symbol;
    const [book,ticker,funding,fee]=await Promise.all([
      exchange.fetchOrderBook(symbol,200),
      exchange.fetchTicker(symbol).catch(()=>null),
      marketType==="swap"&&exchange.has.fetchFundingRate?exchange.fetchFundingRate(symbol).catch(()=>null):Promise.resolve(null),
      exchange.has.fetchTradingFee?exchange.fetchTradingFee(symbol).catch(()=>null):Promise.resolve(null)
    ]);
    const taker=number(fee?.taker??market.taker);
    return {
      exchange:id,marketType,symbol,
      bids:normalizeLevels(book.bids),asks:normalizeLevels(book.asks),
      last:number(ticker?.last),volume24hUsd:number(ticker?.quoteVolume),
      fundingRate:marketType==="swap"?number(funding?.fundingRate??ticker?.info?.fundingRate??ticker?.info?.funding_rate):null,
      takerFee:taker,
      timestamp:book.timestamp||ticker?.timestamp||Date.now(),
      marketUrl:marketUrl(id,base,quote,marketType),
      source:"exchange public API"
    };
  }finally{if(exchange.close)await exchange.close().catch(()=>{});}
}

async function fetchCustom(id,marketType,base,quote){
  const compact=base+quote;
  const underscored=base.toLowerCase()+"_"+quote.toLowerCase();
  if(id==="ourbit"&&marketType==="spot"){
    const symbol=base+"_"+quote;
    const [d,t,symbols]=await Promise.all([
      customJson("https://www.ourbit.com/open/api/v2/market/depth?symbol="+symbol+"&depth=2000"),
      customJson("https://www.ourbit.com/open/api/v2/market/ticker?symbol="+symbol),
      customJson("https://www.ourbit.com/open/api/v2/market/symbols")
    ]);
    const book=d?.data||d, ticker=t?.data||t;
    const symbolInfo=(Array.isArray(symbols?.data)?symbols.data:[]).find(x=>String(x.symbol).toUpperCase()===symbol);
    return {exchange:id,marketType,bids:normalizeLevels(book.bids),asks:normalizeLevels(book.asks),last:number(ticker.last),volume24hUsd:number(ticker.amount),fundingRate:null,takerFee:number(symbolInfo?.taker_fee_rate),timestamp:number(book.timestamp)||Date.now(),marketUrl:marketUrl(id,base,quote,marketType),source:"Ourbit public Spot API"};
  }
  if(id==="ourbit"&&marketType==="swap")throw new Error("Ourbit: в опубликованной документации подтверждён публичный Spot API; публичный USDT-M Perpetual endpoint не подтверждён.");
  if(id==="kcex"&&marketType==="swap")throw new Error("KCEX: в опубликованной документации подтверждён публичный Spot API; публичный USDT-M Perpetual endpoint не подтверждён.");
  if(id==="edgex"&&marketType==="spot")throw new Error("edgeX: публичный API этой платформы предоставляет Perpetual рынки; Spot рынок не подтверждён.");
  if(id==="kcex"&&marketType==="spot"){
    const [d,t,c]=await Promise.all([
      customJson("https://api.kkcex.com/data/api/v1/getDepth?market="+underscored),
      customJson("https://api.kkcex.com/data/api/v1/getTicker?market="+underscored),
      customJson("https://api.kkcex.com/data/api/v1/getMarketConfig")
    ]);
    const cfg=c?.[underscored]||{};
    return {exchange:id,marketType,bids:normalizeLevels(d.bids),asks:normalizeLevels(d.asks),last:number(t.price??d.last),volume24hUsd:number(t.moneyVol),fundingRate:null,takerFee:number(cfg.taker),timestamp:Date.now(),marketUrl:marketUrl(id,base,quote,marketType),source:"KCEX public Spot API"};
  }
  if(id==="ju"&&marketType==="spot"){
    const [d,t]=await Promise.all([
      customJson("https://api.jucoin.com/v1/spot/public/depth?symbol="+underscored+"&limit=1000"),
      customJson("https://api.jucoin.com/v1/spot/public/ticker/24h?symbol="+underscored)
    ]);
    const book=d?.data||d;
    const ticker=Array.isArray(t?.data)?t.data[0]:(t?.data||t);
    return {exchange:id,marketType,bids:normalizeLevels(book.bids),asks:normalizeLevels(book.asks),last:number(ticker.c),volume24hUsd:number(ticker.v),fundingRate:null,takerFee:null,timestamp:book.timestamp||ticker.t||Date.now(),marketUrl:marketUrl(id,base,quote,marketType),source:"JU public Spot API"};
  }
  if(id==="ju"&&marketType==="swap"){
    const [contracts,depth]=await Promise.all([
      customJson("https://api.jucoin.com/v1/future-u/market/public/cg/contracts"),
      customJson("https://api.jucoin.com/v1/future-u/market/public/cg/orderbook?symbol="+base+"-"+quote+"&level=200")
    ]);
    const list=Array.isArray(contracts?.data)?contracts.data:[];
    const contract=list.find(x=>String(x.symbol||"").toUpperCase()===underscored.toUpperCase()||String(x.ticker_id||"").toUpperCase()===base+"-"+quote);
    if(!contract)throw new Error("JU: USDT-M Perpetual контракт "+pair+" не найден.");
    const book=depth?.data||depth;
    const funding=number(contract.funding_rate??contract.next_funding_rate);
    return {exchange:id,marketType,bids:normalizeLevels(book.bids),asks:normalizeLevels(book.asks),last:number(contract.last_price),volume24hUsd:number(contract.target_volume),fundingRate:funding==null?null:funding/100,takerFee:null,timestamp:book.timestamp||Date.now(),marketUrl:marketUrl(id,base,quote,marketType),source:"JU public Perpetual API"};
  }
  if(id==="edgex"&&marketType==="swap"){
    const root="https://edgex-prod-v2.edgex.exchange";
    const metadata=await customJson(root+"/api/v2/public/meta/getMetaData");
    const objects=[];
    const walk=value=>{if(!value||typeof value!=="object")return;if(Array.isArray(value)){for(const item of value)walk(item);return;}objects.push(value);for(const item of Object.values(value))walk(item);};
    walk(metadata?.data??metadata);
    const contract=objects.find(x=>{
      const name=String(x.contractName??x.symbol??x.contractSymbol??"").toUpperCase().replace(/[-_/]/g,"");
      return (name===base+quote||name===base+quote+"PERP")&&x.contractId!=null;
    });
    if(!contract)throw new Error("edgeX: USDT Perpetual контракт "+pair+" не найден в metadata.");
    const contractId=contract.contractId;
    const [depth,funding,ticker]=await Promise.all([
      customJson(root+"/api/v2/public/quote/getDepth?contractId="+encodeURIComponent(contractId)+"&level=200"),
      customJson(root+"/api/v2/public/funding/getLatestFundingRate?contractId="+encodeURIComponent(contractId)).catch(()=>null),
      customJson(root+"/api/v2/public/quote/getTickerSummary?contractId="+encodeURIComponent(contractId)).catch(()=>null)
    ]);
    const bookPayload=depth?.data;
    const book=Array.isArray(bookPayload)?bookPayload[0]:bookPayload;
    const fundingPayload=funding?.data;
    const fundingRecord=Array.isArray(fundingPayload)?fundingPayload[0]:fundingPayload;
    const tickerPayload=ticker?.data;
    const tickerRecord=Array.isArray(tickerPayload)?tickerPayload[0]:tickerPayload;
    return {exchange:id,marketType,bids:normalizeLevels(book?.bids),asks:normalizeLevels(book?.asks),last:number(tickerRecord?.lastPrice??tickerRecord?.last_price),volume24hUsd:number(tickerRecord?.quoteVolume??tickerRecord?.volume24h??tickerRecord?.turnover24h??tickerRecord?.volume24hUsd),fundingRate:number(fundingRecord?.fundingRate??fundingRecord?.funding_rate),takerFee:number(contract.takerFee??contract.taker_fee),timestamp:number(depth?.responseTime)||Date.now(),marketUrl:marketUrl(id,base,quote,marketType),source:"edgeX public Perpetual API"};
  }
  if(id==="levex") throw new Error("LeveX: официальный справочный центр сообщает, что публичный API пока не предоставляется.");
  throw new Error("Для этого рынка публичный endpoint ещё не подключён.");
}

async function fetchMarket(id,marketType,base,quote){
  const config=findExchange(id);
  if(!config) throw new Error("Биржа не найдена.");
  const market=config.custom?await fetchCustom(id,marketType,base,quote):await fetchCcxt(id,marketType,base,quote);
  if(!market.bids?.length||!market.asks?.length)throw new Error("Публичный API не вернул полноценный стакан для этой пары.");
  return market;
}

function bookDepthUsd(levels){return levels.reduce((sum,[price,qty])=>sum+price*qty,0);}
function calculateVwap(levels,notional){
  let remaining=notional,quoteFilled=0,baseFilled=0;
  for(const [price,qty] of levels){
    if(remaining<=0)break;
    const available=price*qty;
    const used=Math.min(remaining,available);
    const base=used/price;
    quoteFilled+=used;baseFilled+=base;remaining-=used;
  }
  const filled=notional-remaining;
  return {
    vwap:baseFilled>0?quoteFilled/baseFilled:null,
    filledUsd:filled,
    baseFilled,
    complete:remaining<=Math.max(0.01,notional*0.000001),
    remainingUsd:Math.max(0,remaining),
    bestPrice:levels[0]?.[0]??null,
    slippagePct:baseFilled>0&&levels[0]?.[0]>0?((quoteFilled/baseFilled)/levels[0][0]-1)*100:null
  };
}

function marketUrl(id,base,quote,marketType){
  const template=EXCHANGE_LINKS[id]?.[marketType];
  return template?template.replaceAll("{base}",base).replaceAll("{quote}",quote):null;
}

export default async function handler(req,res){
  if(req.method!=="GET")return res.status(405).json({error:"Method not allowed"});
  const ids=[...new Set(String(req.query.exchanges||"").split(",").filter(Boolean))];
  const pair=String(req.query.pair||"BTC/USDT").trim().toUpperCase();
  const amount=Number(req.query.amount||1000);
  if(ids.length<1||ids.length>4||ids.some(id=>!findExchange(id)))return res.status(400).json({error:"Выберите от 1 до 4 бирж из утверждённого списка."});
  if(!/^[A-Z0-9]{2,20}\/USDT$/.test(pair)||!Number.isFinite(amount)||amount<=0||amount>10000000)return res.status(400).json({error:"Проверьте пару и сумму сделки в USDT."});
  const [base,quote]=pairParts(pair);
  const requests=[];
  for(const id of ids)for(const marketType of ["spot","swap"])requests.push({id,marketType,promise:fetchMarket(id,marketType,base,quote)});
  const settled=await Promise.allSettled(requests.map(x=>x.promise));
  const markets={},errors=[];
  settled.forEach((item,i)=>{
    const reqItem=requests[i],key=reqItem.id+":"+reqItem.marketType;
    if(item.status==="fulfilled")markets[key]=item.value;
    else errors.push({exchange:reqItem.id,marketType:reqItem.marketType,skipped:true,message:item.reason?.message||"API error"});
  });
  const results=[];
  for(const buyId of ids)for(const sellId of ids){
    if(buyId===sellId)continue;
    const spot=markets[buyId+":spot"],perp=markets[sellId+":swap"];
    if(!spot||!perp)continue;
    const buy=calculateVwap(spot.asks,amount);
    const sell=calculateVwap(perp.bids,amount);
    if(!buy.complete||!sell.complete||buy.vwap==null||sell.vwap==null)continue;
    const grossPct=(sell.vwap/buy.vwap-1)*100;
    const feesKnown=spot.takerFee!=null&&perp.takerFee!=null;
    const feePct=feesKnown?(spot.takerFee+perp.takerFee)*200:null;
    const fundingKnown=perp.fundingRate!=null;
    const fundingPct=fundingKnown?perp.fundingRate*100:null;
    const netPct=feesKnown&&fundingKnown?grossPct-feePct+fundingPct:null;
    results.push({
      pair,buyExchange:buyId,sellExchange:sellId,
      buyPrice:buy.vwap,sellPrice:sell.vwap,
      bestBuyPrice:buy.bestPrice,bestSellPrice:sell.bestPrice,
      grossSpreadPct:grossPct,netSpreadPct:netPct,
      amount,baseAmount:buy.baseFilled,
      buyFeePct:spot.takerFee==null?null:spot.takerFee*100,
      sellFeePct:perp.takerFee==null?null:perp.takerFee*100,
      roundTripFeePct:feePct,
      feeCostUsd:feesKnown?amount*(spot.takerFee+perp.takerFee)*2:null,
      fundingRatePct:fundingPct,
      fundingPnlUsd:fundingKnown?amount*perp.fundingRate:null,
      netProfitUsd:netPct==null?null:amount*netPct/100,
      buyVolume24hUsd:spot.volume24hUsd,sellVolume24hUsd:perp.volume24hUsd,
      buySlippagePct:buy.slippagePct,sellSlippagePct:sell.slippagePct,
      slippagePct:buy.slippagePct!=null&&sell.slippagePct!=null?Math.abs(buy.slippagePct)+Math.abs(sell.slippagePct):null,
      buyDepthUsd:bookDepthUsd(spot.asks),sellDepthUsd:bookDepthUsd(perp.bids),
      liquidityUsd:Math.min(bookDepthUsd(spot.asks),bookDepthUsd(perp.bids)),
      buyFilledUsd:buy.filledUsd,sellFilledUsd:sell.filledUsd,
      buyExchangeName:findExchange(buyId).name,sellExchangeName:findExchange(sellId).name,
      buyUpdatedAt:spot.timestamp,sellUpdatedAt:perp.timestamp,
      buyUrl:marketUrl(buyId,base,quote,"spot"),sellUrl:marketUrl(sellId,base,quote,"swap"),
      feesConfirmed:feesKnown,fundingConfirmed:fundingKnown,
      vwapConfirmed:true,depthConfirmed:true
    });
  }
  results.sort((a,b)=>(b.netProfitUsd??-Infinity)-(a.netProfitUsd??-Infinity));
  return res.status(200).json({
    source:"Public exchange APIs",pair,amount,results,errors,
    exchanges:EXCHANGES.map(({id,name})=>({id,name})),
    notice:"Используются реальные публичные стаканы. Чистая доходность рассчитывается только при наличии комиссий и Funding Rate с обеих сторон. Если данных нет, значение остаётся пустым."
  });
}
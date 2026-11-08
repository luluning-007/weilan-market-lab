import {authorize,json,failure} from '@/lib/http';import {connectionStatus,probe} from '@/lib/ifind';
export async function GET(r:Request){try{await authorize(r);return json(connectionStatus());}catch(e){return failure(e);}}
export async function POST(r:Request){try{await authorize(r,true);return json(await probe());}catch(e){return failure(e);}}

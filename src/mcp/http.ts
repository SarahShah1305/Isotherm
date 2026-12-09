#!/usr/bin/env node
import Fastify from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createIsothermMcpServer } from './server.js';

export async function createMcpHttpServer(secret=process.env.ISOTHERM_WEBHOOK_SECRET??'') {
  const app=Fastify();
  const server=await createIsothermMcpServer();
  const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
  await server.connect(transport);
  app.all('/mcp',async(request,reply)=>{
    const header=request.headers['x-isotherm-secret'];
    const supplied=Array.isArray(header)?header[0]:header;
    if(!secret||!supplied){return reply.code(401).send({error:'Unauthorized'});}
    const a=Buffer.from(secret),b=Buffer.from(supplied);
    if(a.length!==b.length||!timingSafeEqual(a,b))return reply.code(401).send({error:'Unauthorized'});
    reply.hijack();
    await transport.handleRequest(request.raw,reply.raw,request.body);
  });
  app.addHook('onClose',async()=>{await transport.close();await server.close();});
  return app;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.env.MCP_HTTP_PORT??3001);
  const app=await createMcpHttpServer();
  await app.listen({port,host:'0.0.0.0'});
  console.log(`Isotherm MCP HTTP endpoint listening on ${port}/mcp`);
}

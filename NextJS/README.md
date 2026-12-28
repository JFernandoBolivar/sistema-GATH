# GATH — Frontend (Next.js)

Frontend del sistema **GATH — Gestión Administrativa de Talento Humano** de CONATEL.
Construido con Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS y shadcn/ui,
siguiendo una organización por módulos con capas `domain/application/infrastructure/ui`.

## Documentación

- [Manual de Desarrollo](../docs/MANUAL_DESARROLLO.md)
- [Manual de Usuario](../docs/MANUAL_USUARIO.md)
- [README principal](../README.md)

## Comandos rápidos

```bash
pnpm install
pnpm dev
pnpm test:unit --run
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Las variables de entorno están descritas en `NextJS/.env.example`.

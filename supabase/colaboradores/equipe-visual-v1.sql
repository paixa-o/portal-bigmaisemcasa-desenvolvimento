-- Projeção da equipe já autorizada: somente chapa e finalidades, sem dados pessoais adicionais.
create function bigmais_exp.colaboradores_equipe_visual_v1()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d jsonb; equipe jsonb;
begin
 if auth.uid() is null then raise exception using errcode='42501',message='Consulta não autorizada.';end if;
 d:=bigmais_exp.colaboradores_equipe_listar_v1();
 select coalesce(jsonb_agg(p.item || jsonb_build_object('chapa',e.chapa,'finalidades',coalesce(to_jsonb(bigmais_exp.funcionario_finalidades_v1(e.id)),'[]'::jsonb)) order by p.ord),'[]'::jsonb)
 into equipe from jsonb_array_elements(d->'equipe') with ordinality p(item,ord)
 join bigmais_exp.entregadores e on e.id=p.item->>'id'
 where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',p.item->>'loja');
 return jsonb_set(d,'{equipe}',equipe);
end;
$$;
create function public.bigmais_exp_colaboradores_equipe_visual_v1()
returns jsonb language sql stable security invoker set search_path='' as $$select bigmais_exp.colaboradores_equipe_visual_v1();$$;
revoke all on function bigmais_exp.colaboradores_equipe_visual_v1(),public.bigmais_exp_colaboradores_equipe_visual_v1() from public,anon,authenticated,service_role;
grant execute on function bigmais_exp.colaboradores_equipe_visual_v1(),public.bigmais_exp_colaboradores_equipe_visual_v1() to authenticated;

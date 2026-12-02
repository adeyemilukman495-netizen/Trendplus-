-- Retire the legacy creator service marketplace without deleting historical records.
-- Earn is now the verified points/challenges experience only.

begin;

revoke all on table
  public.earn_services,
  public.service_requests,
  public.service_orders,
  public.service_order_events,
  public.service_test_payments,
  public.service_test_ledger
from public, anon, authenticated;

drop policy if exists "Anyone can browse active earn services" on public.earn_services;
drop policy if exists "Members can delete their own earn services" on public.earn_services;
drop policy if exists "Members can publish their own earn services" on public.earn_services;
drop policy if exists "Members can update their own earn services" on public.earn_services;

drop policy if exists "Buyers and sellers can read their service requests" on public.service_requests;
drop policy if exists "Buyers and sellers can read their orders" on public.service_orders;
drop policy if exists "Order participants can read order history" on public.service_order_events;
drop policy if exists "Order participants can read test payments" on public.service_test_payments;
drop policy if exists "Sellers can read their test ledger" on public.service_test_ledger;

revoke all on function public.create_service_request(uuid, text) from public, anon, authenticated;
revoke all on function public.respond_service_request(uuid, text) from public, anon, authenticated;
revoke all on function public.transition_service_order(uuid, text, text) from public, anon, authenticated;
revoke all on function public.simulate_service_test_payment(uuid) from public, anon, authenticated;

commit;

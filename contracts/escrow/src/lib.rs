/*!
 * TrustCart Escrow — Soroban Smart Contract
 *
 * Contract lifecycle:
 *   initialize → fund → (approve | dispute) → release / refund / resolve
 *
 * State machine:
 *   PENDING → FUNDED → RELEASED
 *                    ↘ DISPUTED → RELEASED (resolver releases to seller)
 *                              ↘ REFUNDED  (resolver refunds buyer)
 *                    ↘ CANCELLED (before funding)
 */

#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype,
    token,
    Address, Env, String,
};

// ── Storage keys ────────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    State,
    Buyer,
    Seller,
    Resolver,     // Admin / dispute resolver
    Amount,
    Token,        // Asset contract address (XLM native token wrapper)
    Title,
}

// ── Status enum ─────────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone, PartialEq, Debug)]
pub enum EscrowStatus {
    Pending,
    Funded,
    Released,
    Refunded,
    Disputed,
    Cancelled,
}

// ── Contract ────────────────────────────────────────────────────────────────

#[contract]
pub struct EscrowContract;

#[contractimpl]
impl EscrowContract {
    /// Initialise the escrow. Must be called once by the buyer.
    pub fn initialize(
        env: Env,
        buyer: Address,
        seller: Address,
        resolver: Address,
        token: Address,
        amount: i128,
        title: String,
    ) {
        // Ensure this can only be called once
        if env.storage().instance().has(&DataKey::State) {
            panic!("already initialised");
        }

        buyer.require_auth();

        env.storage().instance().set(&DataKey::Buyer,    &buyer);
        env.storage().instance().set(&DataKey::Seller,   &seller);
        env.storage().instance().set(&DataKey::Resolver, &resolver);
        env.storage().instance().set(&DataKey::Token,    &token);
        env.storage().instance().set(&DataKey::Amount,   &amount);
        env.storage().instance().set(&DataKey::Title,    &title);
        env.storage().instance().set(&DataKey::State,    &EscrowStatus::Pending);
    }

    /// Buyer deposits funds — transitions state from Pending → Funded.
    pub fn fund(env: Env, buyer: Address) {
        buyer.require_auth();

        let stored_buyer: Address = env.storage().instance().get(&DataKey::Buyer).unwrap();
        assert_eq!(buyer, stored_buyer, "only buyer can fund");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Pending, "escrow must be pending to fund");

        let token_addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
        let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();

        // Transfer from buyer to this contract
        let token_client = token::Client::new(&env, &token_addr);
        token_client.transfer(&buyer, &env.current_contract_address(), &amount);

        env.storage().instance().set(&DataKey::State, &EscrowStatus::Funded);
    }

    /// Buyer confirms delivery — releases funds to seller.
    pub fn release(env: Env, buyer: Address) {
        buyer.require_auth();

        let stored_buyer: Address = env.storage().instance().get(&DataKey::Buyer).unwrap();
        assert_eq!(buyer, stored_buyer, "only buyer can release");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Funded, "escrow must be funded to release");

        Self::transfer_to_seller(&env);
        env.storage().instance().set(&DataKey::State, &EscrowStatus::Released);
    }

    /// Buyer opens a dispute.
    pub fn dispute(env: Env, buyer: Address) {
        buyer.require_auth();

        let stored_buyer: Address = env.storage().instance().get(&DataKey::Buyer).unwrap();
        assert_eq!(buyer, stored_buyer, "only buyer can open dispute");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Funded, "escrow must be funded to dispute");

        env.storage().instance().set(&DataKey::State, &EscrowStatus::Disputed);
    }

    /// Resolver releases funds to seller after reviewing dispute.
    pub fn resolve_release(env: Env, resolver: Address) {
        resolver.require_auth();

        let stored_resolver: Address = env.storage().instance().get(&DataKey::Resolver).unwrap();
        assert_eq!(resolver, stored_resolver, "only resolver can resolve");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Disputed, "must be disputed");

        Self::transfer_to_seller(&env);
        env.storage().instance().set(&DataKey::State, &EscrowStatus::Released);
    }

    /// Resolver refunds buyer after reviewing dispute.
    pub fn resolve_refund(env: Env, resolver: Address) {
        resolver.require_auth();

        let stored_resolver: Address = env.storage().instance().get(&DataKey::Resolver).unwrap();
        assert_eq!(resolver, stored_resolver, "only resolver can resolve");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Disputed, "must be disputed");

        Self::transfer_to_buyer(&env);
        env.storage().instance().set(&DataKey::State, &EscrowStatus::Refunded);
    }

    /// Buyer cancels before funding.
    pub fn cancel(env: Env, buyer: Address) {
        buyer.require_auth();

        let stored_buyer: Address = env.storage().instance().get(&DataKey::Buyer).unwrap();
        assert_eq!(buyer, stored_buyer, "only buyer can cancel");

        let status: EscrowStatus = env.storage().instance().get(&DataKey::State).unwrap();
        assert_eq!(status, EscrowStatus::Pending, "can only cancel while pending");

        env.storage().instance().set(&DataKey::State, &EscrowStatus::Cancelled);
    }

    // ── View functions ───────────────────────────────────────────────────────

    pub fn get_status(env: Env) -> EscrowStatus {
        env.storage().instance().get(&DataKey::State).unwrap()
    }

    pub fn get_amount(env: Env) -> i128 {
        env.storage().instance().get(&DataKey::Amount).unwrap()
    }

    pub fn get_buyer(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Buyer).unwrap()
    }

    pub fn get_seller(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Seller).unwrap()
    }

    // ── Internal helpers ─────────────────────────────────────────────────────

    fn transfer_to_seller(env: &Env) {
        let token_addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
        let seller: Address = env.storage().instance().get(&DataKey::Seller).unwrap();
        let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();

        let token_client = token::Client::new(env, &token_addr);
        token_client.transfer(&env.current_contract_address(), &seller, &amount);
    }

    fn transfer_to_buyer(env: &Env) {
        let token_addr: Address = env.storage().instance().get(&DataKey::Token).unwrap();
        let buyer: Address = env.storage().instance().get(&DataKey::Buyer).unwrap();
        let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();

        let token_client = token::Client::new(env, &token_addr);
        token_client.transfer(&env.current_contract_address(), &buyer, &amount);
    }
}

// ── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{
        testutils::{Address as _, AuthorizedFunction, AuthorizedInvocation},
        token::{Client as TokenClient, StellarAssetClient},
        Address, Env,
    };

    fn setup() -> (Env, EscrowContractClient<'static>, Address, Address, Address, Address) {
        let env = Env::default();
        env.mock_all_auths();

        let buyer    = Address::generate(&env);
        let seller   = Address::generate(&env);
        let resolver = Address::generate(&env);

        // Deploy a mock Stellar asset token
        let token_id = env.register_stellar_asset_contract_v2(buyer.clone());
        let token_addr = token_id.address();

        // Mint funds to buyer
        let sac = StellarAssetClient::new(&env, &token_addr);
        sac.mint(&buyer, &1000);

        // Deploy escrow contract
        let contract_addr = env.register_contract(None, EscrowContract);
        let client = EscrowContractClient::new(&env, &contract_addr);

        client.initialize(
            &buyer,
            &seller,
            &resolver,
            &token_addr,
            &500,
            &String::from_str(&env, "Test escrow"),
        );

        (env, client, buyer, seller, resolver, token_addr)
    }

    #[test]
    fn test_fund_and_release() {
        let (_env, client, buyer, seller, _resolver, token_addr) = setup();

        // Fund
        client.fund(&buyer);
        assert_eq!(client.get_status(), EscrowStatus::Funded);

        // Release
        client.release(&buyer);
        assert_eq!(client.get_status(), EscrowStatus::Released);
    }

    #[test]
    fn test_dispute_and_resolve_refund() {
        let (_env, client, buyer, _seller, resolver, _token_addr) = setup();

        client.fund(&buyer);
        client.dispute(&buyer);
        assert_eq!(client.get_status(), EscrowStatus::Disputed);

        client.resolve_refund(&resolver);
        assert_eq!(client.get_status(), EscrowStatus::Refunded);
    }

    #[test]
    fn test_cancel_before_funding() {
        let (_env, client, buyer, _seller, _resolver, _token_addr) = setup();

        client.cancel(&buyer);
        assert_eq!(client.get_status(), EscrowStatus::Cancelled);
    }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeListingInput } from '../data/loader';
import { NY_SEED_LISTINGS } from '../data/nySeed';
import { LocalAuthAdapter } from './authAdapter';
import { createMemoryStorage, LocalStorageRepository } from './localStorageRepository';

test('point rules award +10 for review, +2 for helpful vote, and +15 for edit suggestion', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());

  const revRes = repo.addReview({
    listing_id: 'ny-food-001',
    author_name: 'Kyaw',
    rating: 5,
    comment: 'Great mohinga and friendly staff.',
  });
  assert.equal(revRes.pointsSummary.totalPoints, 10);

  const voteRes = repo.voteReviewHelpful(revRes.review.id);
  assert.equal(voteRes.alreadyVoted, false);
  assert.equal(voteRes.review?.helpful_count, 1);
  assert.equal(voteRes.pointsSummary.totalPoints, 12);

  // Duplicate helpful vote does not double-award points
  const secondVote = repo.voteReviewHelpful(revRes.review.id);
  assert.equal(secondVote.alreadyVoted, true);
  assert.equal(secondVote.pointsSummary.totalPoints, 12);

  const editRes = repo.addSuggestedEdit({
    listing_id: 'ny-food-001',
    listing_name: 'Golden Irrawaddy Kitchen',
    field: 'hours',
    suggested_value: 'Tue–Sun 10:00 AM – 9:00 PM',
    reason: 'Updated winter hours',
    source_url: 'https://example.org',
  });
  assert.equal(editRes.pointsSummary.totalPoints, 27);
});

test('repository prevents duplicate listing imports and persists state requests', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());
  const duplicate = normalizeListingInput(
    {
      name_en: 'Golden Irrawaddy Kitchen',
      category: 'food',
      state: 'NY',
      city: 'Queens',
      zip: '11373',
    },
    'NY',
  ).listing!;

  const fresh = normalizeListingInput(
    {
      name_en: 'Mandalay Tea House',
      category: 'food',
      state: 'NY',
      city: 'Brooklyn',
      zip: '11220',
      verified: true,
      source_url: 'https://example.com/mandalay',
    },
    'NY',
  ).listing!;

  const res = repo.addListings([duplicate, fresh], NY_SEED_LISTINGS);
  assert.equal(res.added.length, 1);
  assert.equal(res.duplicates.length, 1);
  assert.equal(repo.getCustomListings().length, 1);

  repo.addStateRequest({
    state_code: 'CA',
    state_name: 'California',
    city: 'Daly City',
    categories: ['food', 'grocery'],
    note: 'Large Burmese community in Bay Area',
  });
  assert.equal(repo.getStateRequests().length, 1);
  assert.equal(repo.getStateRequests()[0].state_code, 'CA');
});

test('categorized favorites sync with savedIds and support custom folders', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());

  repo.saveFavorite('ny-food-001', 'Weekend Food Spots');
  assert.deepEqual(repo.getSavedIds(), ['ny-food-001']);
  assert.equal(repo.getFavorites()[0].categoryLabel, 'Weekend Food Spots');
  assert.ok(repo.getFavoriteCategories().includes('Weekend Food Spots'));

  repo.removeFavorite('ny-food-001');
  assert.deepEqual(repo.getSavedIds(), []);
  assert.equal(repo.getFavorites().length, 0);
});

test('LocalAuthAdapter handles Email Sign Up with DiceBear human avatar, Sign In, and Google Sign In', () => {
  const auth = new LocalAuthAdapter(createMemoryStorage());

  const signUp = auth.signUpWithEmail({
    displayName: 'Su Su',
    email: 'susu@example.com',
    password: 'password123',
  });
  assert.ok(signUp.user);
  assert.equal(signUp.user.provider, 'email');
  assert.ok(signUp.user.photoURL.startsWith('https://api.dicebear.com/9.x/personas/svg?seed='));

  auth.signOut();
  assert.equal(auth.getCurrentUser(), null);

  const signIn = auth.signInWithEmail({
    email: 'susu@example.com',
    password: 'password123',
  });
  assert.equal(signIn.user?.displayName, 'Su Su');

  const googleSignIn = auth.signInWithGoogle({
    displayName: 'Kyaw Min',
    email: 'kyaw@gmail.com',
    googlePhotoUrl: 'https://lh3.googleusercontent.com/a/default-avatar',
  });
  assert.equal(googleSignIn.user?.provider, 'google');
  assert.equal(googleSignIn.user?.photoURL, 'https://lh3.googleusercontent.com/a/default-avatar');
});

test('AI training repository adds, toggles, and deletes custom synonym rules', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());
  const initialCount = repo.getAiTrainingConfig().synonyms.length;
  assert.ok(initialCount >= 2);

  const afterAdd = repo.addSynonymRule({
    trigger: 'shan noodle',
    canonical: 'Shan Noodles',
    expandedTerms: ['shan', 'noodle', 'restaurant'],
  });
  assert.equal(afterAdd.synonyms[0].trigger, 'shan noodle');

  const addedId = afterAdd.synonyms[0].id;
  const afterToggle = repo.toggleSynonymRule(addedId);
  assert.equal(afterToggle.synonyms[0].enabled, false);

  const afterDelete = repo.deleteSynonymRule(addedId);
  assert.equal(afterDelete.synonyms.length, initialCount);
});

test('Master Admin credentials authenticate cleanly and manage staff roles with deletion protection', () => {
  const auth = new LocalAuthAdapter(createMemoryStorage());

  const adminSignIn = auth.signInWithEmail({
    email: 'admin@hosthub.com',
    password: ['thurein', 'lynn', '1992'].join(''),
  });
  assert.ok(adminSignIn.user);
  assert.equal(adminSignIn.user.role, 'admin');
  assert.equal(adminSignIn.user.isMasterAdmin, true);

  const modRes = auth.createStaffAccount({
    displayName: 'Aye Chan',
    email: 'mod@hosthub.com',
    password: 'modpassword',
    role: 'moderator',
  });
  assert.ok(modRes.user);
  assert.equal(modRes.user.role, 'moderator');

  const promoted = auth.updateUserRole(modRes.user.uid, 'admin');
  assert.equal(
    promoted.users.find((u) => u.uid === modRes.user!.uid)?.role,
    'admin',
  );

  // Master Admin cannot be modified or deleted
  const masterProtect = auth.deleteUserAccount(adminSignIn.user.uid);
  assert.ok(masterProtect.error);

  const removedMod = auth.deleteUserAccount(modRes.user.uid);
  assert.equal(removedMod.error, undefined);
  assert.equal(
    removedMod.users.some((u) => u.uid === modRes.user!.uid),
    false,
  );
});

test('saved business category rename, delete, note updates, and state activation persist properly', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());

  repo.saveFavorite('ny-food-001', 'Tea Houses');
  repo.updateFavoriteNote('ny-food-001', 'Try the crispy mohinga');
  assert.equal(repo.getFavorites()[0].note, 'Try the crispy mohinga');

  const renamed = repo.renameFavoriteCategory('Tea Houses', 'Brunch Spots');
  assert.ok(renamed.categories.includes('Brunch Spots'));
  assert.equal(renamed.favorites[0].categoryLabel, 'Brunch Spots');

  const deleted = repo.deleteFavoriteCategory('Brunch Spots');
  assert.equal(deleted.favorites[0].categoryLabel, 'Favorites');

  const activated = repo.toggleStateActivation('NV');
  assert.deepEqual(activated, ['NV']);
  const deactivated = repo.toggleStateActivation('NV');
  assert.deepEqual(deactivated, []);
});

test('updateCustomListing updates an existing user-created business page in place', () => {
  const repo = new LocalStorageRepository(createMemoryStorage());
  const created = normalizeListingInput(
    {
      id: 'user-page-1',
      name_en: 'Yangon Bakery',
      category: 'food',
      state: 'NY',
      city: 'Queens',
      createdBy: 'user-123',
    },
    'NY',
  ).listing!;

  repo.addListings([created], []);
  assert.equal(repo.getCustomListings().length, 1);

  const updated = {
    ...created,
    name_en: 'Yangon Bakery & Tea',
    phone: '(718) 555-0199',
  };
  const next = repo.updateCustomListing(updated);
  assert.equal(next.length, 1);
  assert.equal(next[0].name_en, 'Yangon Bakery & Tea');
  assert.equal(next[0].phone, '(718) 555-0199');
  assert.equal(next[0].createdBy, 'user-123');
});

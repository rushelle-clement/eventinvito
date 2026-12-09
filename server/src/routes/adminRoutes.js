const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
    listInvitations,
    updateInvitationLocks,
    listAccounts,
    createUserAccount,
    updateUserAccount,
    activateAccount,
    activateUpgrade,
    accountInvitations,
    givePackage,
    newInvitationWithPackage,
    deleteUserAccount,
    passwordSuggestion,
    listCustomDesigns,
    updateCustomDesign,
} = require("../controllers/adminController");

const router = express.Router();

// Admins only
router.use(requireAuth, requireRole("admin"));

router.get("/users", listAccounts);
router.post("/users", createUserAccount);
router.patch("/users/:id", updateUserAccount);
router.post("/users/:id/activate", activateAccount);
router.post("/users/:id/delete", deleteUserAccount); // for good: the account, its invitations, guests and files // the couple paid for the package they chose
router.get("/password-suggestion", passwordSuggestion);
router.get("/custom-designs", listCustomDesigns);
router.patch("/custom-designs/:key", updateCustomDesign);
router.get("/invitations", listInvitations); // published invitations and what changed after
router.patch("/invitations/:id", updateInvitationLocks); // allow one name change
router.post("/invitations/:id/upgrade", activateUpgrade); // the couple paid to upgrade this invitation
router.get("/users/:id/invitations", accountInvitations); // all of one account's invitations, for giving a package
router.post("/users/:id/invitations", newInvitationWithPackage); // paid for another card not started yet: a new draft with its package on
router.post("/invitations/:id/package", givePackage); // the couple paid before asking: give this invitation a package

module.exports = router;

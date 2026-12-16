import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import {
  addresses as addressSeed,
  allergies as allergySeed,
  broadcasts as broadcastSeed,
  complaints as complaintSeed,
  deliveries as deliverySeed,
  holidays as holidaySeed,
  menus as menuSeed,
  notifications as notificationSeed,
  pauses as pauseSeed,
  plans as planSeed,
  providers as providerSeed,
  skips as skipSeed,
  subscriptions as subscriptionSeed,
  users as userSeed,
  walletLogs as walletSeed,
} from "../data/seedData.js";
import { createMemoryDeliveryEngine } from "../services/deliveryEngine.js";

const clone = (value) => JSON.parse(JSON.stringify(value));
const dayKey = (value = new Date()) => {
  const date = new Date(value);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};
const startOfDay = (value = new Date()) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};
const sameDay = (a, b) => dayKey(a) === dayKey(b);
const publicUser = (user) => {
  if (!user) return null;
  const { password, ...safe } = user;
  return safe;
};

export async function createDummyStore() {
  const users = await Promise.all(
    userSeed.map(async (user) => ({
      ...user,
      password: await bcrypt.hash(user.password, 10),
      createdAt: new Date().toISOString(),
    })),
  );
  const addresses = clone(addressSeed);
  const allergies = allergySeed.map((row) => ({ ...row, createdAt: new Date().toISOString() }));
  const providers = clone(providerSeed);
  const plans = clone(planSeed);
  const menus = clone(menuSeed);
  const holidays = clone(holidaySeed);
  const subscriptions = clone(subscriptionSeed);
  const skips = clone(skipSeed);
  const pauses = clone(pauseSeed);
  const deliveries = clone(deliverySeed);
  const complaints = complaintSeed.map((row) => ({ ...row, createdAt: new Date().toISOString() }));
  const walletLogs = walletSeed.map((row) => ({ ...row, createdAt: new Date().toISOString() }));
  const broadcasts = broadcastSeed.map((row) => ({ ...row, createdAt: new Date().toISOString() }));
  const notifications = notificationSeed.map((row) => ({ ...row, createdAt: new Date().toISOString() }));
  const cronLogs = [
    {
      id: "cron-seed",
      ranAt: new Date().toISOString(),
      summary: "Dummy kitchen seeded with today's allergy-aware lunch board.",
    },
  ];

  const generateDeliveries = createMemoryDeliveryEngine({
    users,
    addresses,
    allergies,
    holidays,
    menus,
    subscriptions,
    skips,
    pauses,
    deliveries,
    walletLogs,
    notifications,
    id: randomUUID,
  });

  function userById(id) {
    return users.find((user) => user.id === id) || null;
  }
  function providerById(id) {
    return providers.find((provider) => provider.id === id) || null;
  }
  function providerByUser(userId) {
    return providers.find((provider) => provider.userId === userId) || null;
  }
  function notify(userId, title, message) {
    notifications.unshift({
      id: randomUUID(),
      userId,
      title,
      message,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  function decorateProvider(provider) {
    return {
      ...clone(provider),
      owner: publicUser(userById(provider.userId)),
      plans: plans.filter((plan) => plan.providerId === provider.id),
    };
  }
  function decorateSubscription(sub) {
    return {
      ...clone(sub),
      customer: publicUser(userById(sub.customerId)),
      provider: decorateProvider(providerById(sub.providerId)),
      skips: skips.filter((row) => row.subscriptionId === sub.id),
      pauses: pauses.filter((row) => row.subscriptionId === sub.id),
    };
  }
  function decorateDelivery(delivery) {
    const sub = subscriptions.find((row) => row.id === delivery.subscriptionId);
    return {
      ...clone(delivery),
      address: addresses.find((row) => row.id === delivery.addressId) || null,
      subscription: sub ? decorateSubscription(sub) : null,
      menu: menus.find(
        (menu) =>
          menu.providerId === sub?.providerId &&
          sameDay(menu.date, delivery.deliveryDate) &&
          (menu.mealType === delivery.mealType || menu.mealType === "BOTH"),
      ) || null,
    };
  }
  function isPaused(sub, date) {
    return pauses.some(
      (pause) =>
        pause.subscriptionId === sub.id &&
        startOfDay(date) >= startOfDay(pause.startDate) &&
        startOfDay(date) <= startOfDay(pause.endDate),
    );
  }
  function isSkipped(sub, date) {
    return skips.some((skip) => skip.subscriptionId === sub.id && sameDay(skip.skipDate, date));
  }
  function isHoliday(providerId, date) {
    return holidays.some((holiday) => holiday.providerId === providerId && sameDay(holiday.date, date));
  }
  function applyMenuRules(sub, menu) {
    const customerAllergies = allergies.filter((row) => row.userId === sub.customerId).map((row) => row.allergen.toLowerCase());
    const substitutedItems = {};
    let isConflict = false;
    const items = (menu?.items || []).map((item) => {
      const dislikeHit = sub.dislikes.some((dislike) => item.toLowerCase().includes(dislike.toLowerCase()));
      if (dislikeHit) isConflict = true;
      const allergyHit = customerAllergies.some((allergen) => item.toLowerCase().includes(allergen));
      if (allergyHit && menu.substitutes?.[item]) {
        substitutedItems[item] = menu.substitutes[item];
        return menu.substitutes[item];
      }
      return item;
    });
    return { items, substitutedItems, isConflict };
  }

  return {
    mode: "dummy",

    async findUserByEmail(email) {
      const value = String(email || "").trim();
      if (!value) return null;
      const lowered = value.toLowerCase();
      const digits = value.replace(/\D/g, "").slice(-10);
      return (
        users.find((user) => user.email.toLowerCase() === lowered) ||
        users.find((user) => user.id === value) ||
        (digits.length === 10 && users.find((user) => String(user.phone || "").replace(/\D/g, "").endsWith(digits))) ||
        null
      );
    },
    async findUserByPhone(phone) {
      return users.find((user) => user.phone === phone) || null;
    },
    async findUserById(id) {
      return userById(id);
    },
    async createUser({ name, email, password, phone, role = "CUSTOMER" }) {
      const user = {
        id: randomUUID(),
        name,
        email: email.toLowerCase(),
        phone,
        password: await bcrypt.hash(password, 10),
        role,
        walletBalance: role === "CUSTOMER" ? 500 : 0,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      if (role === "CUSTOMER") {
        walletLogs.unshift({
          id: randomUUID(),
          userId: user.id,
          amount: 500,
          type: "CREDIT",
          reason: "Welcome dummy wallet credit",
          createdAt: new Date().toISOString(),
        });
      }
      return user;
    },
    async updateUser(id, patch) {
      const user = userById(id);
      if (!user) return null;
      Object.assign(user, patch);
      return user;
    },

    async listProviders({ approvedOnly = true } = {}) {
      return providers
        .filter((provider) => (approvedOnly ? provider.isApproved : true))
        .map(decorateProvider);
    },
    async getProvider(id) {
      const provider = providerById(id);
      return provider ? decorateProvider(provider) : null;
    },
    async getMyProvider(userId) {
      const provider = providerByUser(userId);
      return provider ? decorateProvider(provider) : null;
    },
    async createProvider(userId, payload) {
      if (providerByUser(userId)) throw new Error("Provider profile already exists");
      const provider = {
        id: randomUUID(),
        userId,
        businessName: payload.businessName,
        description: payload.description,
        fssaiLicense: payload.fssaiLicense,
        isApproved: false,
        lunchCapacity: Number(payload.lunchCapacity) || 50,
        dinnerCapacity: Number(payload.dinnerCapacity) || 50,
        pincodesServed: payload.pincodesServed || [],
        emoji: "🍱",
      };
      providers.push(provider);
      const admin = users.find((user) => user.role === "ADMIN");
      if (admin) notify(admin.id, "Provider pending", `${provider.businessName} asked for dummy approval.`);
      return decorateProvider(provider);
    },
    async setProviderApproval(id, isApproved) {
      const provider = providerById(id);
      if (!provider) return null;
      provider.isApproved = isApproved;
      notify(provider.userId, isApproved ? "Kitchen approved" : "Kitchen rejected", isApproved
        ? "Your dummy kitchen can take subscriptions now."
        : "Admin turned the dummy kitchen off.");
      return decorateProvider(provider);
    },

    async listPlans(providerId) {
      return plans.filter((plan) => plan.providerId === providerId);
    },
    async createPlan(userId, payload) {
      const provider = providerByUser(userId);
      if (!provider) throw new Error("Provider profile missing");
      const plan = {
        id: randomUUID(),
        providerId: provider.id,
        title: payload.title,
        price: Number(payload.price),
        mealType: payload.mealType,
        durationDays: Number(payload.durationDays),
      };
      plans.push(plan);
      return plan;
    },

    async listMenus(providerId) {
      return menus
        .filter((menu) => menu.providerId === providerId)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    },
    async todayMenu(providerId) {
      return menus.filter((menu) => menu.providerId === providerId && sameDay(menu.date, new Date()));
    },
    async upsertMenu(userId, payload) {
      const provider = providerByUser(userId);
      if (!provider) throw new Error("Provider profile missing");
      const existing = menus.find(
        (menu) =>
          menu.providerId === provider.id &&
          sameDay(menu.date, payload.date) &&
          menu.mealType === payload.mealType,
      );
      if (existing) {
        Object.assign(existing, {
          items: payload.items,
          substitutes: payload.substitutes || {},
        });
        return existing;
      }
      const menu = {
        id: randomUUID(),
        providerId: provider.id,
        date: new Date(payload.date).toISOString(),
        mealType: payload.mealType,
        items: payload.items,
        substitutes: payload.substitutes || {},
      };
      menus.push(menu);
      return menu;
    },

    async listHolidays(providerId) {
      return holidays.filter((holiday) => holiday.providerId === providerId);
    },
    async addHoliday(userId, payload) {
      const provider = providerByUser(userId);
      const holiday = {
        id: randomUUID(),
        providerId: provider.id,
        date: new Date(payload.date).toISOString(),
        reason: payload.reason,
      };
      holidays.push(holiday);
      return holiday;
    },

    async listAddresses(userId) {
      return addresses.filter((row) => row.userId === userId && !row.deletedAt);
    },
    async addAddress(userId, payload) {
      if (payload.isDefault) {
        addresses.filter((row) => row.userId === userId).forEach((row) => {
          row.isDefault = false;
        });
      }
      const address = { id: randomUUID(), userId, landmark: payload.landmark || null, isDefault: Boolean(payload.isDefault), ...payload };
      addresses.push(address);
      return address;
    },
    async updateAddress(userId, id, payload) {
      const address = addresses.find((row) => row.id === id && row.userId === userId && !row.deletedAt);
      if (!address) throw new Error("Address not found");
      if (payload.isDefault) {
        addresses.filter((row) => row.userId === userId && !row.deletedAt).forEach((row) => {
          row.isDefault = false;
        });
      }
      Object.assign(address, {
        label: payload.label,
        building: payload.building,
        street: payload.street,
        area: payload.area,
        city: payload.city,
        pincode: payload.pincode,
        landmark: payload.landmark || null,
        isDefault: payload.isDefault === undefined ? address.isDefault : Boolean(payload.isDefault),
      });
      if (!address.isDefault && !addresses.some((row) => row.userId === userId && !row.deletedAt && row.isDefault)) {
        address.isDefault = true;
      }
      return address;
    },
    async removeAddress(userId, id) {
      const address = addresses.find((row) => row.id === id && row.userId === userId && !row.deletedAt);
      if (!address) throw new Error("Address not found");
      const others = addresses.filter((row) => row.userId === userId && row.id !== id && !row.deletedAt);
      const fallback = others.find((row) => row.isDefault) || others[0];
      const open = ["SCHEDULED", "PREPARING", "OUT_FOR_DELIVERY"];
      const using = deliveries.filter((row) => row.addressId === id && open.includes(row.status));
      if (using.length && !fallback) {
        throw new Error("This is your only address and it still has scheduled dabbas. Add another address first.");
      }
      using.forEach((row) => {
        row.addressId = fallback.id;
      });
      if (address.isDefault && fallback) fallback.isDefault = true;
      const leftover = deliveries.some((row) => row.addressId === id);
      if (leftover) {
        address.deletedAt = new Date().toISOString();
        address.isDefault = false;
      } else {
        const index = addresses.findIndex((row) => row.id === id);
        if (index >= 0) addresses.splice(index, 1);
      }
    },
    async listAllergies(userId) {
      return allergies.filter((row) => row.userId === userId);
    },
    async addAllergy(userId, allergen) {
      const row = { id: randomUUID(), userId, allergen, createdAt: new Date().toISOString() };
      allergies.push(row);
      return row;
    },
    async removeAllergy(userId, id) {
      const index = allergies.findIndex((row) => row.id === id && row.userId === userId);
      if (index >= 0) allergies.splice(index, 1);
    },

    async listSubscriptions(userId, role) {
      const rows =
        role === "ADMIN"
          ? subscriptions
          : role === "PROVIDER"
            ? subscriptions.filter((sub) => providerByUser(userId)?.id === sub.providerId)
            : subscriptions.filter((sub) => sub.customerId === userId);
      return rows.map(decorateSubscription);
    },
    async getSubscription(id) {
      const sub = subscriptions.find((row) => row.id === id);
      return sub ? decorateSubscription(sub) : null;
    },
    async createSubscription(userId, { providerId, planId, mealType, likes, dislikes, spicePreference, addressId }) {
      const plan = plans.find((row) => row.id === planId);
      const provider = providerById(providerId);
      const user = userById(userId);
      const address = addresses.find((row) => row.id === addressId && row.userId === userId);
      if (!plan || !provider?.isApproved) throw new Error("Plan is not available");
      if (!address) throw new Error("Choose a delivery address");
      if (!provider.pincodesServed.includes(address.pincode)) {
        throw new Error("This kitchen does not serve that pincode");
      }
      if (user.walletBalance < plan.price) throw new Error("Dummy wallet does not have enough balance");
      user.walletBalance -= plan.price;
      walletLogs.unshift({
        id: randomUUID(),
        userId,
        amount: plan.price,
        type: "DEBIT",
        reason: `${provider.businessName} · ${plan.title}`,
        createdAt: new Date().toISOString(),
      });
      const start = startOfDay();
      const end = startOfDay();
      end.setDate(end.getDate() + plan.durationDays);
      const sub = {
        id: randomUUID(),
        customerId: userId,
        providerId,
        planId,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        mealType: mealType || plan.mealType,
        status: "ACTIVE",
        autoRenew: false,
        likes: likes || [],
        dislikes: dislikes || [],
        spicePreference: spicePreference || "Medium",
      };
      subscriptions.unshift(sub);
      notify(userId, "Subscription started", `Dummy subscription with ${provider.businessName} is active.`);
      notify(provider.userId, "New subscriber", `${user.name} subscribed to ${plan.title}.`);
      return decorateSubscription(sub);
    },
    async updateSubscription(id, userId, patch) {
      const sub = subscriptions.find((row) => row.id === id && row.customerId === userId);
      if (!sub) return null;
      Object.assign(sub, patch);
      return decorateSubscription(sub);
    },
    async skipSubscription(id, userId, skipDate) {
      const sub = subscriptions.find((row) => row.id === id && row.customerId === userId);
      if (!sub) throw new Error("Subscription not found");
      const skip = { id: randomUUID(), subscriptionId: id, skipDate: new Date(skipDate).toISOString() };
      skips.push(skip);
      deliveries
        .filter((row) => row.subscriptionId === id && sameDay(row.deliveryDate, skipDate) && row.status === "SCHEDULED")
        .forEach((row) => {
          row.status = "SKIPPED";
          row.notes = "Customer skip";
        });
      return skip;
    },
    async pauseSubscription(id, userId, { startDate, endDate, reason }) {
      const sub = subscriptions.find((row) => row.id === id && row.customerId === userId);
      if (!sub) throw new Error("Subscription not found");
      sub.status = "PAUSED";
      const pause = {
        id: randomUUID(),
        subscriptionId: id,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        reason: reason || "",
      };
      pauses.push(pause);
      return decorateSubscription(sub);
    },
    async resumeSubscription(id, userId) {
      const sub = subscriptions.find((row) => row.id === id && row.customerId === userId);
      if (!sub) throw new Error("Subscription not found");
      sub.status = "ACTIVE";
      return decorateSubscription(sub);
    },
    async changeDeliveryAddress(id, userId, { targetDate, mealType, addressId }) {
      const sub = subscriptions.find((row) => row.id === id && row.customerId === userId);
      if (!sub) throw new Error("Subscription not found");
      const address = addresses.find((row) => row.id === addressId && row.userId === userId);
      if (!address) throw new Error("Address not found");
      const provider = providerById(sub.providerId);
      if (provider && !provider.pincodesServed.includes(address.pincode)) {
        throw new Error("This kitchen does not serve that pincode");
      }
      const delivery = deliveries.find(
        (row) =>
          row.subscriptionId === id &&
          sameDay(row.deliveryDate, targetDate) &&
          (row.mealType === mealType || mealType === "BOTH"),
      );
      if (!delivery) throw new Error("No delivery found for that slot");
      if (!["SCHEDULED"].includes(delivery.status)) {
        throw new Error("This dabba is already in the kitchen");
      }
      delivery.addressId = addressId;
      delivery.notes = `Temporary address: ${address.label}`;
      return decorateDelivery(delivery);
    },

    async listDeliveries(userId, role) {
      const rows = deliveries.filter((delivery) => {
        const sub = subscriptions.find((row) => row.id === delivery.subscriptionId);
        if (!sub) return false;
        if (role === "ADMIN") return true;
        if (role === "PROVIDER") return providerByUser(userId)?.id === sub.providerId;
        return sub.customerId === userId;
      });
      return rows
        .sort((a, b) => new Date(b.deliveryDate) - new Date(a.deliveryDate))
        .map(decorateDelivery);
    },
    async kitchenBoard(userId) {
      const provider = providerByUser(userId);
      if (!provider) throw new Error("Provider profile missing");
      const today = deliveries
        .filter((delivery) => {
          const sub = subscriptions.find((row) => row.id === delivery.subscriptionId);
          return sub?.providerId === provider.id && sameDay(delivery.deliveryDate, new Date());
        })
        .map(decorateDelivery);
      return {
        provider: decorateProvider(provider),
        menus: menus.filter((menu) => menu.providerId === provider.id && sameDay(menu.date, new Date())),
        holidays: holidays.filter((holiday) => holiday.providerId === provider.id),
        broadcasts: broadcasts.filter((row) => row.providerId === provider.id),
        deliveries: today,
        subscribers: subscriptions.filter((sub) => sub.providerId === provider.id).map(decorateSubscription),
        cronLogs: clone(cronLogs.slice(0, 5)),
      };
    },

    async getCookingPlanner(providerId, date) {
      const provider = providerById(providerId);
      if (!provider) return null;
      const target = date ? new Date(date) : new Date();
      const rows = deliveries
        .filter((delivery) => {
          const sub = subscriptions.find((row) => row.id === delivery.subscriptionId);
          return sub?.providerId === providerId && sameDay(delivery.deliveryDate, target);
        })
        .map((delivery) => {
          const sub = subscriptions.find((row) => row.id === delivery.subscriptionId);
          return { ...delivery, subscription: sub };
        });
      const { buildCookingBreakdown } = await import("../controllers/providerController.js");
      return {
        date: dayKey(target),
        ...buildCookingBreakdown(rows),
        lunchCapacity: provider.lunchCapacity,
        dinnerCapacity: provider.dinnerCapacity,
      };
    },

    async listComplaints(userId, role) {
      const rows = complaints.filter((complaint) => {
        if (role === "ADMIN") return true;
        if (role === "PROVIDER") {
          const delivery = deliveries.find((row) => row.id === complaint.deliveryId);
          const sub = subscriptions.find((row) => row.id === delivery?.subscriptionId);
          return sub?.providerId === providerByUser(userId)?.id;
        }
        return complaint.customerId === userId;
      });
      return rows.map((complaint) => ({
        ...clone(complaint),
        customer: publicUser(userById(complaint.customerId)),
        delivery: decorateDelivery(deliveries.find((row) => row.id === complaint.deliveryId)),
      }));
    },
    async createComplaint(userId, payload) {
      const delivery = deliveries.find((row) => row.id === payload.deliveryId);
      const sub = subscriptions.find((row) => row.id === delivery?.subscriptionId);
      if (!delivery || sub?.customerId !== userId) throw new Error("Delivery not found");
      const complaint = {
        id: randomUUID(),
        customerId: userId,
        deliveryId: payload.deliveryId,
        category: payload.category,
        description: payload.description,
        isResolved: false,
        createdAt: new Date().toISOString(),
      };
      complaints.unshift(complaint);
      const provider = providerById(sub.providerId);
      notify(provider.userId, "New complaint", payload.category.replaceAll("_", " "));
      return complaint;
    },
    async resolveComplaint(id) {
      const complaint = complaints.find((row) => row.id === id);
      if (!complaint) return null;
      complaint.isResolved = true;
      notify(complaint.customerId, "Complaint resolved", "The dummy kitchen marked your ticket resolved.");
      return complaint;
    },

    async listWallet(userId) {
      const user = userById(userId);
      return {
        balance: user?.walletBalance || 0,
        logs: walletLogs.filter((row) => row.userId === userId),
      };
    },
    async topUp(userId, amount) {
      const user = userById(userId);
      const credit = Number(amount);
      if (!user || credit <= 0) throw new Error("Invalid top-up");
      user.walletBalance += credit;
      const log = {
        id: randomUUID(),
        userId,
        amount: credit,
        type: "CREDIT",
        reason: "Dummy wallet top-up",
        createdAt: new Date().toISOString(),
      };
      walletLogs.unshift(log);
      return { balance: user.walletBalance, log };
    },

    async listNotifications(userId) {
      return notifications.filter((row) => row.userId === userId);
    },
    async markNotificationsRead(userId) {
      notifications.filter((row) => row.userId === userId).forEach((row) => {
        row.isRead = true;
      });
    },
    async listBroadcasts(providerId) {
      return broadcasts.filter((row) => row.providerId === providerId);
    },
    async createBroadcast(userId, message) {
      const provider = providerByUser(userId);
      const broadcast = {
        id: randomUUID(),
        providerId: provider.id,
        message,
        createdAt: new Date().toISOString(),
      };
      broadcasts.unshift(broadcast);
      subscriptions
        .filter((sub) => sub.providerId === provider.id && sub.status === "ACTIVE")
        .forEach((sub) => notify(sub.customerId, provider.businessName, message));
      return broadcast;
    },

    async adminBoard() {
      return {
        providers: providers.map(decorateProvider),
        complaints: await this.listComplaints(null, "ADMIN"),
        subscriptions: subscriptions.map(decorateSubscription),
        cronLogs: clone(cronLogs.slice(0, 8)),
      };
    },

    async runDailyCron() {
      let advanced = 0;
      for (const delivery of deliveries) {
        if (sameDay(delivery.deliveryDate, new Date()) && ["SCHEDULED", "PREPARING"].includes(delivery.status)) {
          delivery.status = delivery.status === "SCHEDULED" ? "PREPARING" : "OUT_FOR_DELIVERY";
          advanced += 1;
        }
      }

      const tomorrow = startOfDay();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const result = await generateDeliveries(tomorrow);
      const summary = `${result.summary} Advanced ${advanced} live dabbas.`;
      cronLogs.unshift({ id: randomUUID(), ranAt: new Date().toISOString(), summary });
      return { ...result, advanced, summary };
    },
  };
}


// /**
//  * Service for managing user blacklist operations
//  * Handles adding, checking, and removing users from blacklist
//  */
// export const blacklistService = {
//   /**
//    * Add a user to the blacklist
//    * @param userId User's unique identifier
//    * @param userName User's display name
//    * @returns Created blacklist entry
//    */
//   async addToBlacklist(userId: string, userName: string) {
//     // return await prisma.blacklist.create({
//     //   data: {
//     //     userId,
//     //     userName
//     //   }
//     // });
//   },

//   /**
//    * Check if a user is blacklisted
//    * @param userId User's unique identifier
//    * @returns Boolean indicating if user is blacklisted
//    */
//   async isBlacklisted(userId: string) {
//     // const blacklistEntry = await prisma.blacklist.findFirst({
//     //   where: { userId }
//     // });
//     // return !!blacklistEntry;
//   },

//   /**
//    * Remove a user from the blacklist
//    * @param userId User's unique identifier
//    * @returns Result of deletion operation
//    */
//   async removeUserFromBlacklist(userId: string) {
//     // return await prisma.blacklist.deleteMany({
//     //   where: { userId }
//     // });
//   }
// };